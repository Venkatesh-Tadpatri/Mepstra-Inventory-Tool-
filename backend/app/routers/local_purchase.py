from datetime import date

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, get_db
from app.models.inventory import Item, Location, UploadDocument
from app.models.user import User
from app.schemas.local_purchase import LocalPurchaseConfirmRequest
from app.services.bill_ocr_service import extract_bill_from_image
from app.services.inventory_helpers import add_stock_in, generate_batch_code, make_item_identity
from app.services.upload_storage_service import save_uploaded_file

router = APIRouter(prefix="/api/local-purchase", tags=["Local Purchase"])

ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp"}


@router.post("/extract")
async def extract_bill(
    file: UploadFile = File(...),
    _: User = Depends(get_current_user),
):
    media_type = file.content_type or "image/jpeg"
    if media_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(status_code=400, detail="Please upload a JPEG, PNG, or WEBP photo of the bill.")

    image_bytes = await file.read()
    if not image_bytes:
        raise HTTPException(status_code=400, detail="The uploaded photo is empty.")

    extracted = extract_bill_from_image(image_bytes, media_type)

    bill_date = None
    if extracted.bill_date:
        try:
            bill_date = date.fromisoformat(extracted.bill_date.strip()).isoformat()
        except ValueError:
            bill_date = None  # model returned something unparseable - fall back to today's date on the frontend

    return {
        "vendor": extracted.vendor or "",
        "vendor_location": extracted.vendor_location or "",
        "purchase_date": bill_date,
        "items": [
            {
                "material_name": item.material_name,
                "qty": item.quantity,
                "rate": item.unit_price,
            }
            for item in extracted.items
        ],
    }


@router.post("/confirm")
async def confirm_local_purchase(
    payload: str = Form(...),
    file: UploadFile | None = File(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    data = LocalPurchaseConfirmRequest.model_validate_json(payload)
    location = db.query(Location).filter(Location.id == data.location_id).first()
    if not location:
        raise HTTPException(status_code=404, detail="Location not found")

    created = 0
    updated = 0
    total_amount = sum((entry.qty or 0) * (entry.rate or 0) for entry in data.items)
    purchase_date = data.purchase_date or date.today()
    outstanding_amount = max(total_amount - (data.paid_amount or 0), 0)

    try:
        for entry in data.items:
            material_name = entry.material_name.strip()
            if not material_name:
                continue

            item = db.query(Item).filter(Item.item_code == material_name).first()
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
                barcode = make_item_identity(material_name)
                item = Item(
                    item_code=material_name,
                    description=entry.description or material_name,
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
                    reference=data.vendor,
                    supplier=data.vendor,
                    created_by=current_user.id,
                    batch=generate_batch_code(material_name, purchase_date),
                    purchase_date=purchase_date,
                    invoice_date=purchase_date,
                    payment_status=data.payment_status,
                    unit_rate=entry.rate or 0,
                    received_by=current_user.name,
                )

        db.commit()
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=400, detail=f"Could not save these items: {exc}")

    file_bytes = await file.read() if file else b""
    stored_path = save_uploaded_file(file_bytes, file.filename) if file and file_bytes else ""
    db.add(
        UploadDocument(
            doc_type="LOCAL_PURCHASE",
            file_name=file.filename if file else "manual-entry",
            stored_path=stored_path,
            vendor=data.vendor,
            vendor_location=data.vendor_location,
            invoice_date=purchase_date,
            payment_status=data.payment_status,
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
