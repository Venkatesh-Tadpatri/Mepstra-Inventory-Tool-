import io
from datetime import datetime, timedelta
from pathlib import Path
from typing import List

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, get_db, require_role
from app.models.inventory import (
    Item,
    ItemStock,
    Location,
    StockTransaction,
    TransactionType,
    UploadDocument,
)
from app.models.user import User, UserRole
from app.schemas.inventory import (
    DESCRIPTION_MAX_LENGTH,
    ExcelConfirmRequest,
    InvoiceConfirmRequest,
    ItemCreate,
    ItemOut,
    ItemUpdate,
    LocationCreate,
    LocationOut,
    PurchaseInvoiceRef,
    PurchaseSummaryOut,
    PurchaseVendorSummary,
    StockTransactionCreate,
    StockTransactionOut,
    UploadDocumentOut,
)
from app.services.file_import_service import generate_inventory_template, parse_inventory_file
from app.services.invoice_import_service import parse_invoice_pdf
from app.services.inventory_helpers import add_stock_in, item_with_status
from app.services.upload_storage_service import read_stored_file, save_uploaded_file

router = APIRouter(prefix="/api/inventory", tags=["Inventory"])

WRITE_ROLES = (UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.STORE_MANAGER)


@router.get("/locations", response_model=List[LocationOut])
def list_locations(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return db.query(Location).order_by(Location.name).all()


@router.post("/locations", response_model=LocationOut, status_code=201)
def create_location(
    payload: LocationCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_role(*WRITE_ROLES)),
):
    if db.query(Location).filter(Location.name == payload.name).first():
        raise HTTPException(status_code=400, detail="Location already exists")
    location = Location(name=payload.name)
    db.add(location)
    db.commit()
    db.refresh(location)
    return location


@router.get("/items", response_model=List[ItemOut])
def list_items(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    items = db.query(Item).order_by(Item.item_code).all()
    return [item_with_status(db, item) for item in items]


@router.post("/items", response_model=ItemOut, status_code=201)
def create_item(
    payload: ItemCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_role(*WRITE_ROLES)),
):
    if db.query(Item).filter(Item.item_code == payload.item_code).first():
        raise HTTPException(status_code=400, detail="Item code already exists")
    item = Item(**payload.model_dump())
    db.add(item)
    db.commit()
    db.refresh(item)
    return item_with_status(db, item)


@router.get("/items/template")
def download_item_template(_: User = Depends(get_current_user)):
    content = generate_inventory_template()
    return StreamingResponse(
        io.BytesIO(content),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="inventory_upload_template.xlsx"'},
    )


def _clip(text, max_length=DESCRIPTION_MAX_LENGTH):
    if text and len(text) > max_length:
        return text[:max_length]
    return text


def _upsert_inventory_rows(db: Session, rows: List[dict]) -> dict:
    created = 0
    updated = 0
    for row in rows:
        item_code = (row.get("item_code") or "").strip()
        if not item_code:
            continue
        description = _clip(row.get("description"))
        item = db.query(Item).filter(Item.item_code == item_code).first()
        if item:
            item.description = description or item.description
            item.uom = row.get("uom") or item.uom
            if row.get("rate") is not None:
                item.rate = row["rate"]
            if row.get("reorder_level") is not None:
                item.reorder_level = row["reorder_level"]
            if row.get("barcode"):
                item.barcode = row["barcode"]
            if row.get("brand"):
                item.brand = row["brand"]
            updated += 1
        else:
            db.add(
                Item(
                    item_code=item_code,
                    description=description or item_code,
                    uom=row.get("uom") or "Nos",
                    rate=row.get("rate") or 0,
                    reorder_level=row.get("reorder_level") or 0,
                    barcode=row.get("barcode"),
                    brand=row.get("brand"),
                )
            )
            created += 1
    try:
        db.commit()
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=400, detail=f"Could not save these items: {exc}")
    return {"created": created, "updated": updated, "total_rows": len(rows)}


@router.post("/items/upload")
async def upload_items(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    _: User = Depends(require_role(*WRITE_ROLES)),
):
    rows = await parse_inventory_file(file)
    return _upsert_inventory_rows(db, rows)


@router.post("/items/parse-excel")
async def parse_excel(
    file: UploadFile = File(...),
    _: User = Depends(get_current_user),
):
    rows = await parse_inventory_file(file)
    return {"items": rows}


@router.post("/items/confirm-excel-upload")
async def confirm_excel_upload(
    file: UploadFile = File(...),
    payload: str = Form(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    data = ExcelConfirmRequest.model_validate_json(payload)
    rows = [item.model_dump() for item in data.items]
    result = _upsert_inventory_rows(db, rows)

    file_bytes = await file.read()
    stored_path = save_uploaded_file(file_bytes, file.filename)
    db.add(
        UploadDocument(
            doc_type="EXCEL",
            file_name=file.filename,
            stored_path=stored_path,
            items_count=result["total_rows"],
            created_count=result["created"],
            updated_count=result["updated"],
            uploaded_by=current_user.id,
        )
    )
    db.commit()
    return result


@router.post("/items/parse-invoice")
async def parse_invoice(
    file: UploadFile = File(...),
    _: User = Depends(get_current_user),
):
    return await parse_invoice_pdf(file)


@router.post("/items/confirm-invoice-upload")
async def confirm_invoice_upload(
    file: UploadFile = File(...),
    payload: str = Form(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    data = InvoiceConfirmRequest.model_validate_json(payload)
    location = db.query(Location).filter(Location.id == data.location_id).first()
    if not location:
        raise HTTPException(status_code=404, detail="Location not found")

    created = 0
    updated = 0
    try:
        for entry in data.items:
            part_number = entry.part_number.strip()
            if not part_number:
                continue

            item = db.query(Item).filter(Item.item_code == part_number).first()
            if item:
                if entry.description:
                    item.description = entry.description
                if entry.rate:
                    item.rate = entry.rate
                if entry.brand:
                    item.brand = entry.brand
                updated += 1
            else:
                item = Item(
                    item_code=part_number,
                    description=entry.description or part_number,
                    uom="Nos",
                    rate=entry.rate or 0,
                    reorder_level=0,
                    brand=entry.brand,
                )
                db.add(item)
                db.flush()
                created += 1

            if entry.qty and entry.qty > 0:
                add_stock_in(
                    db,
                    item_id=item.id,
                    location_id=data.location_id,
                    qty=entry.qty,
                    reference=data.invoice_no,
                    supplier=data.vendor,
                    created_by=current_user.id,
                )

        db.commit()
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=400, detail=f"Could not save these items: {exc}")

    file_bytes = await file.read()
    stored_path = save_uploaded_file(file_bytes, file.filename)
    db.add(
        UploadDocument(
            doc_type="INVOICE",
            file_name=file.filename,
            stored_path=stored_path,
            vendor=data.vendor,
            invoice_no=data.invoice_no,
            items_count=len(data.items),
            created_count=created,
            updated_count=updated,
            uploaded_by=current_user.id,
        )
    )
    db.commit()

    return {"created": created, "updated": updated, "total_rows": len(data.items)}


PERIOD_DAYS = {"week": 7, "month": 30, "year": 365}


@router.get("/items/upload-history", response_model=List[UploadDocumentOut])
def list_upload_history(
    period: str = "all",
    start_date: str | None = None,
    end_date: str | None = None,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    query = db.query(UploadDocument)
    if start_date or end_date:
        if start_date:
            query = query.filter(UploadDocument.uploaded_at >= datetime.fromisoformat(start_date))
        if end_date:
            query = query.filter(
                UploadDocument.uploaded_at < datetime.fromisoformat(end_date) + timedelta(days=1)
            )
    else:
        days = PERIOD_DAYS.get(period)
        if days:
            query = query.filter(UploadDocument.uploaded_at >= datetime.utcnow() - timedelta(days=days))
    docs = query.order_by(UploadDocument.uploaded_at.desc()).limit(200).all()
    return [
        UploadDocumentOut(
            id=doc.id,
            doc_type=doc.doc_type,
            file_name=doc.file_name,
            vendor=doc.vendor,
            invoice_no=doc.invoice_no,
            items_count=doc.items_count,
            created_count=doc.created_count,
            updated_count=doc.updated_count,
            uploaded_by_name=doc.uploaded_by_user.name if doc.uploaded_by_user else None,
            uploaded_at=doc.uploaded_at,
        )
        for doc in docs
    ]


@router.get("/purchases/summary", response_model=PurchaseSummaryOut)
def get_purchase_summary(
    start_date: str | None = None,
    end_date: str | None = None,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    if start_date:
        range_start = datetime.fromisoformat(start_date)
    else:
        today = datetime.utcnow()
        range_start = datetime(today.year, today.month, 1)
    if end_date:
        range_end = datetime.fromisoformat(end_date) + timedelta(days=1)
    elif range_start.month == 12:
        range_end = datetime(range_start.year + 1, 1, 1)
    else:
        range_end = datetime(range_start.year, range_start.month + 1, 1)

    rows = (
        db.query(
            StockTransaction.supplier,
            StockTransaction.reference,
            StockTransaction.qty,
            StockTransaction.created_at,
            Item.rate,
        )
        .join(Item, Item.id == StockTransaction.item_id)
        .filter(
            StockTransaction.type == TransactionType.IN,
            StockTransaction.supplier.isnot(None),
            StockTransaction.supplier != "",
            StockTransaction.created_at >= range_start,
            StockTransaction.created_at < range_end,
        )
        .all()
    )

    invoice_docs = (
        db.query(UploadDocument)
        .filter(
            UploadDocument.doc_type == "INVOICE",
            UploadDocument.vendor.isnot(None),
            UploadDocument.vendor != "",
            UploadDocument.uploaded_at >= range_start,
            UploadDocument.uploaded_at < range_end,
        )
        .order_by(UploadDocument.uploaded_at.desc())
        .all()
    )
    doc_map = {}
    for doc in invoice_docs:
        doc_map.setdefault(doc.vendor, []).append(
            PurchaseInvoiceRef(
                id=doc.id, file_name=doc.file_name, invoice_no=doc.invoice_no, uploaded_at=doc.uploaded_at
            )
        )

    vendor_map = {}
    invoice_keys = set()
    total_amount = 0.0
    total_qty = 0.0

    for supplier, reference, qty, created_at, rate in rows:
        amount = qty * rate
        total_amount += amount
        total_qty += qty
        invoice_keys.add((supplier, reference))

        vendor = vendor_map.setdefault(
            supplier,
            {"invoices": set(), "items_qty": 0.0, "total_amount": 0.0, "last_purchase_at": created_at},
        )
        vendor["invoices"].add(reference)
        vendor["items_qty"] += qty
        vendor["total_amount"] += amount
        if created_at > vendor["last_purchase_at"]:
            vendor["last_purchase_at"] = created_at

    vendors = [
        PurchaseVendorSummary(
            vendor=supplier,
            invoices_count=len(data["invoices"]),
            items_qty=round(data["items_qty"], 2),
            total_amount=round(data["total_amount"], 2),
            last_purchase_at=data["last_purchase_at"],
            invoices=doc_map.get(supplier, []),
        )
        for supplier, data in vendor_map.items()
    ]
    vendors.sort(key=lambda v: v.total_amount, reverse=True)

    return PurchaseSummaryOut(
        total_amount=round(total_amount, 2),
        total_qty=round(total_qty, 2),
        total_invoices=len(invoice_keys),
        vendors=vendors,
    )


FILE_MEDIA_TYPES = {
    ".pdf": "application/pdf",
    ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ".xls": "application/vnd.ms-excel",
    ".csv": "text/csv",
}


@router.get("/items/upload-history/{doc_id}/file")
def get_upload_history_file(
    doc_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    doc = db.query(UploadDocument).filter(UploadDocument.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    content = read_stored_file(doc.stored_path)
    media_type = FILE_MEDIA_TYPES.get(Path(doc.file_name).suffix.lower(), "application/octet-stream")
    return StreamingResponse(
        io.BytesIO(content),
        media_type=media_type,
        headers={"Content-Disposition": f'inline; filename="{doc.file_name}"'},
    )


@router.put("/items/{item_id}", response_model=ItemOut)
def update_item(
    item_id: int,
    payload: ItemUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_role(*WRITE_ROLES)),
):
    item = db.query(Item).filter(Item.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(item, field, value)
    db.commit()
    db.refresh(item)
    return item_with_status(db, item)


@router.delete("/items/{item_id}", status_code=204)
def delete_item(
    item_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_role(UserRole.SUPER_ADMIN, UserRole.ADMIN)),
):
    item = db.query(Item).filter(Item.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    db.delete(item)
    db.commit()
    return None


@router.get("/transactions", response_model=List[StockTransactionOut])
def list_transactions(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
    item_id: int | None = None,
):
    query = db.query(StockTransaction)
    if item_id:
        query = query.filter(StockTransaction.item_id == item_id)
    return query.order_by(StockTransaction.created_at.desc()).limit(500).all()


@router.post("/transactions", response_model=StockTransactionOut, status_code=201)
def create_transaction(
    payload: StockTransactionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(*WRITE_ROLES)),
):
    item = db.query(Item).filter(Item.id == payload.item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    location = db.query(Location).filter(Location.id == payload.location_id).first()
    if not location:
        raise HTTPException(status_code=404, detail="Location not found")

    stock_row = (
        db.query(ItemStock)
        .filter(ItemStock.item_id == payload.item_id, ItemStock.location_id == payload.location_id)
        .first()
    )
    if not stock_row:
        stock_row = ItemStock(item_id=payload.item_id, location_id=payload.location_id, quantity=0)
        db.add(stock_row)
        db.flush()

    if payload.type == TransactionType.IN:
        stock_row.quantity += payload.qty
    elif payload.type == TransactionType.OUT:
        if stock_row.quantity < payload.qty:
            raise HTTPException(status_code=400, detail="Insufficient stock for this transaction")
        stock_row.quantity -= payload.qty
    else:
        stock_row.quantity = payload.qty

    transaction = StockTransaction(
        **payload.model_dump(),
        created_by=current_user.id,
    )
    db.add(transaction)
    db.commit()
    db.refresh(transaction)
    return transaction
