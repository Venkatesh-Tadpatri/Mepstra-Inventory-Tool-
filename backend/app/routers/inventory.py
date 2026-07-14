import io
from collections import defaultdict
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import List

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import StreamingResponse
from sqlalchemy import func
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
    FinancialInvoiceConfirmRequest,
    InvoiceConfirmRequest,
    InvoicePaymentUpdate,
    ItemCreate,
    ItemOut,
    ItemUpdate,
    LocationCreate,
    LocationOut,
    ManualInvoiceRequest,
    PurchaseInvoiceRef,
    PurchaseSummaryOut,
    PurchaseVendorSummary,
    StockTransactionCreate,
    StockTransactionOut,
    UploadDocumentOut,
)
from app.services.barcode_service import generate_symbol_png
from app.services.file_import_service import generate_inventory_template, parse_inventory_file
from app.services.invoice_import_service import parse_invoice_pdf
from app.services.inventory_helpers import (
    add_stock_in,
    derive_status,
    generate_batch_code,
    get_allocated_qty_map,
    get_available_qty,
    get_available_qty_map,
    item_with_status,
    make_item_identity,
)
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
def list_items(
    search: str | None = None,
    invoice_no: str | None = None,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    query = db.query(Item)
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            (Item.item_code.ilike(term)) | (Item.description.ilike(term)) | (Item.barcode.ilike(term))
        )
    if invoice_no:
        query = query.join(StockTransaction, StockTransaction.item_id == Item.id).filter(
            StockTransaction.invoice_no.ilike(f"%{invoice_no.strip()}%")
        )
    items = query.order_by(Item.item_code).distinct().all()
    qty_map = get_available_qty_map(db)
    allocated_map = get_allocated_qty_map(db)
    return [
        (
            lambda latest: {
                "id": item.id,
                "item_code": item.item_code,
                "description": item.description,
                "uom": item.uom,
                "rate": item.rate,
                "reorder_level": item.reorder_level,
                "barcode": item.barcode or make_item_identity(item.item_code),
                "qr_code": item.qr_code or make_item_identity(item.item_code),
                "brand": item.brand,
                "commodity": item.commodity,
                "item_type": item.item_type,
                "is_fabricated": item.is_fabricated,
                "parent_item_id": item.parent_item_id,
                "available_qty": qty_map.get(item.id, 0.0),
                "reserved_qty": 0,
                "allocated_qty": allocated_map.get(item.id, 0.0),
                "status": derive_status(qty_map.get(item.id, 0.0), item.reorder_level),
                "last_invoice_no": latest.invoice_no if latest else None,
                "last_invoice_date": latest.invoice_date if latest else None,
            }
        )(
            db.query(StockTransaction)
            .filter(StockTransaction.item_id == item.id, StockTransaction.type == TransactionType.IN)
            .order_by(StockTransaction.created_at.desc())
            .first()
        )
        for item in items
    ]


@router.get("/items/lookup")
def lookup_item_by_code(
    code: str,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    normalized = code.strip().upper()
    item = (
        db.query(Item)
        .filter(
            (func.upper(Item.barcode) == normalized)
            | (func.upper(Item.qr_code) == normalized)
            | (func.upper(Item.item_code) == normalized)
        )
        .first()
    )
    if not item:
        raise HTTPException(status_code=404, detail="No item found for this code")
    return item_with_status(db, item)


@router.post("/items", response_model=ItemOut, status_code=201)
def create_item(
    payload: ItemCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_role(*WRITE_ROLES)),
):
    if db.query(Item).filter(Item.item_code == payload.item_code).first():
        raise HTTPException(status_code=400, detail="Item code already exists")
    data = payload.model_dump()
    data["barcode"] = data.get("barcode") or make_item_identity(data["item_code"])
    data["qr_code"] = data.get("qr_code") or data["barcode"]
    item = Item(**data)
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
            if row.get("qr_code"):
                item.qr_code = row["qr_code"]
            if row.get("brand"):
                item.brand = row["brand"]
            if row.get("commodity"):
                item.commodity = row["commodity"]
            if row.get("item_type"):
                item.item_type = row["item_type"]
            if row.get("is_fabricated") is not None:
                item.is_fabricated = row["is_fabricated"]
            if row.get("parent_item_id") is not None:
                item.parent_item_id = row["parent_item_id"]
            updated += 1
        else:
            barcode = row.get("barcode") or make_item_identity(item_code)
            db.add(
                Item(
                    item_code=item_code,
                    description=description or item_code,
                    uom=row.get("uom") or "Nos",
                    rate=row.get("rate") or 0,
                    reorder_level=row.get("reorder_level") or 0,
                    barcode=barcode,
                    qr_code=row.get("qr_code") or barcode,
                    brand=row.get("brand"),
                    commodity=row.get("commodity"),
                    item_type=row.get("item_type") or "STANDARD",
                    is_fabricated=bool(row.get("is_fabricated")),
                    parent_item_id=row.get("parent_item_id"),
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
    items_total = sum((entry.qty or 0) * (entry.rate or 0) for entry in data.items)
    # The invoice's actual printed total (extracted from the PDF or entered by hand) is the
    # source of truth for what's owed - it accounts for tax/discount/rounding that a plain
    # sum of line-item qty*rate can miss. Only fall back to the item sum when no total was
    # captured at all.
    total_amount = data.total_amount if data.total_amount is not None else items_total
    invoice_date = data.invoice_date or date.today()
    payment_due_date = invoice_date + timedelta(days=max(data.credit_period_days or 0, 0))
    outstanding_amount = max(total_amount - (data.paid_amount or 0), 0)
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
                if entry.commodity:
                    item.commodity = entry.commodity
                if not item.barcode:
                    item.barcode = make_item_identity(item.item_code)
                if not item.qr_code:
                    item.qr_code = item.barcode
                updated += 1
            else:
                barcode = make_item_identity(part_number)
                item = Item(
                    item_code=part_number,
                    description=entry.description or part_number,
                    uom="Nos",
                    rate=entry.rate or 0,
                    reorder_level=0,
                    barcode=barcode,
                    qr_code=barcode,
                    brand=entry.brand,
                    commodity=entry.commodity,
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
                    batch=entry.batch or generate_batch_code(part_number, invoice_date),
                    manufacturing_date=entry.manufacturing_date,
                    expiry_date=entry.expiry_date,
                    purchase_date=invoice_date,
                    invoice_no=data.invoice_no,
                    invoice_date=invoice_date,
                    po_number=data.po_number,
                    payment_status=data.payment_status,
                    unit_rate=entry.rate or 0,
                    received_by=current_user.name,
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
            vendor_location=data.vendor_location,
            invoice_no=data.invoice_no,
            invoice_date=invoice_date,
            po_number=data.po_number,
            payment_status=data.payment_status,
            credit_period_days=data.credit_period_days,
            payment_due_date=payment_due_date,
            paid_amount=data.paid_amount,
            outstanding_amount=outstanding_amount,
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
    vendor: str | None = None,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    query = db.query(UploadDocument)
    if vendor:
        query = query.filter(UploadDocument.vendor == vendor)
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
            invoice_date=doc.invoice_date,
            po_number=doc.po_number,
            payment_status=doc.payment_status,
            credit_period_days=doc.credit_period_days,
            payment_due_date=doc.payment_due_date,
            paid_amount=doc.paid_amount,
            outstanding_amount=doc.outstanding_amount,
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
            StockTransaction.unit_rate,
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

    for supplier, reference, qty, created_at, unit_rate, item_rate in rows:
        amount = qty * (unit_rate or item_rate or 0)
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


@router.get("/items/{item_id}/invoice-history")
def get_item_invoice_history(
    item_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    item = db.query(Item).filter(Item.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    rows = (
        db.query(StockTransaction)
        .filter(StockTransaction.item_id == item_id, StockTransaction.type == TransactionType.IN)
        .order_by(StockTransaction.created_at.desc())
        .limit(100)
        .all()
    )
    return [
        {
            "transaction_id": row.id,
            "invoice_no": row.invoice_no or row.reference,
            "invoice_date": row.invoice_date,
            "vendor": row.supplier,
            "po_number": row.po_number,
            "payment_status": row.payment_status,
            "qty": row.qty,
            "unit_rate": row.unit_rate or item.rate,
            "amount": round(row.qty * (row.unit_rate or item.rate or 0), 2),
            "batch": row.batch,
            "purchase_date": row.purchase_date,
            "created_at": row.created_at,
        }
        for row in rows
    ]


@router.get("/items/{item_id}/symbol.png")
def get_item_symbol(
    item_id: int,
    kind: str = "barcode",
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    item = db.query(Item).filter(Item.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    text = (item.qr_code if kind == "qr" else item.barcode) or make_item_identity(item.item_code)
    content = generate_symbol_png(text, kind)
    return StreamingResponse(io.BytesIO(content), media_type="image/png")


@router.get("/availability")
def get_stock_availability(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    rows = (
        db.query(ItemStock, Item, Location)
        .join(Item, Item.id == ItemStock.item_id)
        .join(Location, Location.id == ItemStock.location_id)
        .order_by(Item.item_code, Location.name)
        .all()
    )
    allocated_map = get_allocated_qty_map(db)
    return [
        {
            "item_id": item.id,
            "item_code": item.item_code,
            "description": item.description,
            "commodity": item.commodity,
            "location": location.name,
            "available_qty": stock.quantity,
            "reserved_qty": 0,
            "allocated_qty": allocated_map.get(item.id, 0.0),
            "status": derive_status(stock.quantity, item.reorder_level),
        }
        for stock, item, location in rows
    ]


@router.get("/batch-recommendations")
def get_batch_recommendations(
    item_id: int | None = None,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    query = (
        db.query(
            StockTransaction.item_id,
            StockTransaction.batch,
            StockTransaction.supplier,
            StockTransaction.purchase_date,
            StockTransaction.expiry_date,
            func.sum(StockTransaction.qty).label("qty"),
            Item.item_code,
            Item.description,
        )
        .join(Item, Item.id == StockTransaction.item_id)
        .filter(StockTransaction.type == TransactionType.IN)
        .group_by(
            StockTransaction.item_id,
            StockTransaction.batch,
            StockTransaction.supplier,
            StockTransaction.purchase_date,
            StockTransaction.expiry_date,
            Item.item_code,
            Item.description,
        )
    )
    if item_id:
        query = query.filter(StockTransaction.item_id == item_id)
    rows = query.all()
    rows = sorted(rows, key=lambda r: (r.expiry_date or date.max, r.purchase_date or date.max, r.item_code))
    recommendations = []
    for idx, row in enumerate(rows):
        if row.expiry_date and row.expiry_date <= date.today() + timedelta(days=30):
            recommendation = "Issue first - expiry approaching"
        elif idx == 0 or row.item_id != rows[idx - 1].item_id:
            recommendation = "Issue first by FIFO/FEFO"
        else:
            recommendation = "Issue after older batches"
        recommendations.append(
            {
                "item_id": row.item_id,
                "item_code": row.item_code,
                "description": row.description,
                "batch": row.batch,
                "supplier": row.supplier,
                "available_qty": float(row.qty or 0),
                "purchase_date": row.purchase_date,
                "expiry_date": row.expiry_date,
                "recommendation": recommendation,
            }
        )
    return recommendations[:200]


@router.get("/price-trends")
def get_price_trends(
    item_id: int | None = None,
    commodity: str | None = None,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    query = (
        db.query(StockTransaction, Item)
        .join(Item, Item.id == StockTransaction.item_id)
        .filter(StockTransaction.type == TransactionType.IN)
    )
    if item_id:
        query = query.filter(StockTransaction.item_id == item_id)
    if commodity:
        query = query.filter(Item.commodity == commodity)

    buckets = defaultdict(lambda: {"rates": [], "qty": 0.0})
    vendor_totals = defaultdict(lambda: {"amount": 0.0, "qty": 0.0, "last_purchase": None})
    for trx, item in query.order_by(StockTransaction.created_at).all():
        rate = trx.unit_rate or item.rate or 0
        if rate <= 0:
            continue
        period_date = trx.purchase_date or trx.invoice_date or trx.created_at.date()
        period = f"{period_date.year}-{period_date.month:02d}"
        buckets[period]["rates"].append(rate)
        buckets[period]["qty"] += trx.qty
        if trx.supplier:
            vendor_totals[trx.supplier]["amount"] += trx.qty * rate
            vendor_totals[trx.supplier]["qty"] += trx.qty
            if not vendor_totals[trx.supplier]["last_purchase"] or trx.created_at > vendor_totals[trx.supplier]["last_purchase"]:
                vendor_totals[trx.supplier]["last_purchase"] = trx.created_at

    trends = [
        {
            "period": period,
            "average_rate": round(sum(data["rates"]) / len(data["rates"]), 2),
            "min_rate": round(min(data["rates"]), 2),
            "max_rate": round(max(data["rates"]), 2),
            "purchase_qty": round(data["qty"], 2),
        }
        for period, data in sorted(buckets.items())
    ]
    vendors = [
        {
            "vendor": vendor,
            "average_rate": round(data["amount"] / data["qty"], 2) if data["qty"] else 0,
            "purchase_qty": round(data["qty"], 2),
            "total_amount": round(data["amount"], 2),
            "last_purchase_at": data["last_purchase"],
        }
        for vendor, data in vendor_totals.items()
    ]
    vendors.sort(key=lambda row: row["total_amount"], reverse=True)
    return {"trends": trends, "vendors": vendors}


@router.get("/suppliers/financials")
def get_supplier_financials(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    docs = (
        db.query(UploadDocument)
        .filter(UploadDocument.doc_type == "INVOICE", UploadDocument.vendor.isnot(None), UploadDocument.vendor != "")
        .all()
    )
    vendor_map = defaultdict(
        lambda: {
            "total_purchase_amount": 0.0,
            "paid_amount": 0.0,
            "outstanding_amount": 0.0,
            "pending_invoices": 0,
            "overdue_invoices": 0,
            "last_purchase_at": None,
        }
    )
    today = date.today()
    for doc in docs:
        data = vendor_map[doc.vendor]
        amount = doc.outstanding_amount + doc.paid_amount
        data["total_purchase_amount"] += amount
        data["paid_amount"] += doc.paid_amount or 0
        data["outstanding_amount"] += doc.outstanding_amount or 0
        if doc.payment_status != "PAID":
            data["pending_invoices"] += 1
        if doc.payment_due_date and doc.payment_due_date < today and doc.payment_status != "PAID":
            data["overdue_invoices"] += 1
        if not data["last_purchase_at"] or doc.uploaded_at > data["last_purchase_at"]:
            data["last_purchase_at"] = doc.uploaded_at
    rows = [{"vendor": vendor, **data} for vendor, data in vendor_map.items()]
    rows.sort(key=lambda row: row["outstanding_amount"], reverse=True)
    return rows


@router.post("/items/manual-invoice", response_model=UploadDocumentOut, status_code=201)
def create_manual_invoice(
    payload: ManualInvoiceRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """A lightweight supplier-financials record — vendor, total amount, and date only,
    with no items and no stock impact. Starts as fully outstanding (Pending); use the
    payment-update endpoint once it's paid or partially paid."""
    doc = UploadDocument(
        doc_type="INVOICE",
        file_name="Manual Entry",
        stored_path="",
        vendor=payload.vendor.strip(),
        invoice_date=payload.invoice_date,
        payment_status="PENDING",
        payment_due_date=payload.invoice_date,
        paid_amount=0,
        outstanding_amount=payload.total_amount,
        items_count=0,
        created_count=0,
        updated_count=0,
        uploaded_by=current_user.id,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    return UploadDocumentOut(
        id=doc.id,
        doc_type=doc.doc_type,
        file_name=doc.file_name,
        vendor=doc.vendor,
        invoice_no=doc.invoice_no,
        invoice_date=doc.invoice_date,
        po_number=doc.po_number,
        payment_status=doc.payment_status,
        credit_period_days=doc.credit_period_days,
        payment_due_date=doc.payment_due_date,
        paid_amount=doc.paid_amount,
        outstanding_amount=doc.outstanding_amount,
        items_count=doc.items_count,
        created_count=doc.created_count,
        updated_count=doc.updated_count,
        uploaded_by_name=current_user.name,
        uploaded_at=doc.uploaded_at,
    )


@router.post("/items/confirm-financial-invoice", response_model=UploadDocumentOut, status_code=201)
async def confirm_financial_invoice(
    file: UploadFile = File(...),
    payload: str = Form(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Record a supplier invoice for financial tracking straight from its PDF - vendor,
    invoice no., date and total are pre-filled by /items/parse-invoice and confirmed here,
    same as manual entry but with the original file kept and no items/stock impact."""
    data = FinancialInvoiceConfirmRequest.model_validate_json(payload)

    file_bytes = await file.read()
    stored_path = save_uploaded_file(file_bytes, file.filename)

    doc = UploadDocument(
        doc_type="INVOICE",
        file_name=file.filename,
        stored_path=stored_path,
        vendor=data.vendor.strip(),
        invoice_no=data.invoice_no,
        invoice_date=data.invoice_date,
        payment_status="PENDING",
        payment_due_date=data.invoice_date,
        paid_amount=0,
        outstanding_amount=data.total_amount,
        items_count=0,
        created_count=0,
        updated_count=0,
        uploaded_by=current_user.id,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    return UploadDocumentOut(
        id=doc.id,
        doc_type=doc.doc_type,
        file_name=doc.file_name,
        vendor=doc.vendor,
        invoice_no=doc.invoice_no,
        invoice_date=doc.invoice_date,
        po_number=doc.po_number,
        payment_status=doc.payment_status,
        credit_period_days=doc.credit_period_days,
        payment_due_date=doc.payment_due_date,
        paid_amount=doc.paid_amount,
        outstanding_amount=doc.outstanding_amount,
        items_count=doc.items_count,
        created_count=doc.created_count,
        updated_count=doc.updated_count,
        uploaded_by_name=current_user.name,
        uploaded_at=doc.uploaded_at,
    )


@router.put("/items/upload-history/{doc_id}/payment", response_model=UploadDocumentOut)
def update_invoice_payment(
    doc_id: int,
    payload: InvoicePaymentUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    """Update payment status/paid amount/credit terms on an already-recorded invoice
    (uploaded or manually entered) — e.g. marking a credit invoice as paid once it is."""
    doc = db.query(UploadDocument).filter(UploadDocument.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Invoice not found")
    if doc.doc_type != "INVOICE":
        raise HTTPException(status_code=400, detail="Only invoices carry payment terms")

    total_amount = (doc.outstanding_amount or 0) + (doc.paid_amount or 0)
    doc.payment_status = payload.payment_status
    doc.paid_amount = max(payload.paid_amount, 0)
    doc.outstanding_amount = max(total_amount - doc.paid_amount, 0)
    doc.credit_period_days = max(payload.credit_period_days, 0)
    base_date = doc.invoice_date or doc.uploaded_at.date()
    doc.payment_due_date = base_date + timedelta(days=doc.credit_period_days)

    db.commit()
    db.refresh(doc)
    return UploadDocumentOut(
        id=doc.id,
        doc_type=doc.doc_type,
        file_name=doc.file_name,
        vendor=doc.vendor,
        invoice_no=doc.invoice_no,
        invoice_date=doc.invoice_date,
        po_number=doc.po_number,
        payment_status=doc.payment_status,
        credit_period_days=doc.credit_period_days,
        payment_due_date=doc.payment_due_date,
        paid_amount=doc.paid_amount,
        outstanding_amount=doc.outstanding_amount,
        items_count=doc.items_count,
        created_count=doc.created_count,
        updated_count=doc.updated_count,
        uploaded_by_name=doc.uploaded_by_user.name if doc.uploaded_by_user else None,
        uploaded_at=doc.uploaded_at,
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
    if not item.barcode:
        item.barcode = make_item_identity(item.item_code)
    if not item.qr_code:
        item.qr_code = item.barcode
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

    transaction_data = payload.model_dump()
    if payload.type == TransactionType.IN and not transaction_data.get("batch"):
        transaction_data["batch"] = generate_batch_code(item.item_code, date.today())

    transaction = StockTransaction(
        **transaction_data,
        created_by=current_user.id,
    )
    db.add(transaction)
    db.commit()
    db.refresh(transaction)
    return transaction
