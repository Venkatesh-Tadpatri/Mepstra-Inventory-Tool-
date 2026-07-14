import io
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, get_db
from app.models.bom import BomHeader
from app.models.inventory import Item
from app.models.project import ProjectAllocation
from app.models.purchase import PurchaseRequisition, RequisitionStatus
from app.models.user import User
from app.services.bom_check_service import run_bom_check
from app.services.inventory_helpers import derive_status, get_available_qty, make_item_identity
from app.services.label_pdf_service import generate_label_sheet_pdf
from app.services.report_excel_service import generate_report_excel
from app.services.report_pdf_service import generate_report_pdf

router = APIRouter(prefix="/api/reports", tags=["Reports"])

PDF_MEDIA = "application/pdf"
XLSX_MEDIA = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


def _stream(content: bytes, media_type: str, filename: str) -> StreamingResponse:
    return StreamingResponse(
        io.BytesIO(content),
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


def _inventory_rows(db: Session):
    items = db.query(Item).order_by(Item.item_code).all()
    columns = ["Item Code", "Description", "UOM", "Rate", "Available Qty", "Status", "Value"]
    rows = []
    for item in items:
        qty = get_available_qty(db, item.id)
        status = derive_status(qty, item.reorder_level)
        rows.append([item.item_code, item.description, item.uom, item.rate, qty, status, round(qty * item.rate, 2)])
    return columns, rows


@router.get("/inventory.pdf")
def inventory_pdf(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    columns, rows = _inventory_rows(db)
    pdf = generate_report_pdf("Stock Valuation Report", columns, rows)
    return _stream(pdf, PDF_MEDIA, "stock_valuation_report.pdf")


@router.get("/inventory.xlsx")
def inventory_excel(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    columns, rows = _inventory_rows(db)
    excel = generate_report_excel("Stock Valuation Report", columns, rows)
    return _stream(excel, XLSX_MEDIA, "stock_valuation_report.xlsx")


def _recommendation_rows(db: Session, ids: str | None = None):
    query = db.query(PurchaseRequisition).filter(PurchaseRequisition.status == RequisitionStatus.OPEN)
    if ids:
        id_list = [int(part) for part in ids.split(",") if part.strip().isdigit()]
        if id_list:
            query = query.filter(PurchaseRequisition.id.in_(id_list))
    reqs = query.all()
    columns = ["Item Code", "Description", "Required Qty", "Available Qty", "To Purchase"]
    rows = [
        [r.item.item_code, r.item.description, r.required_qty, r.available_qty, r.to_purchase_qty]
        for r in reqs
    ]
    return columns, rows


@router.get("/purchase-recommendations.pdf")
def recommendations_pdf(
    ids: str | None = None, db: Session = Depends(get_db), _: User = Depends(get_current_user)
):
    columns, rows = _recommendation_rows(db, ids)
    pdf = generate_report_pdf("Auto Purchase Recommendation", columns, rows)
    return _stream(pdf, PDF_MEDIA, "purchase_recommendations.pdf")


@router.get("/purchase-recommendations.xlsx")
def recommendations_excel(
    ids: str | None = None, db: Session = Depends(get_db), _: User = Depends(get_current_user)
):
    columns, rows = _recommendation_rows(db, ids)
    excel = generate_report_excel("Auto Purchase Recommendation", columns, rows)
    return _stream(excel, XLSX_MEDIA, "purchase_recommendations.xlsx")


class RecommendationRowIn(BaseModel):
    item_code: str
    description: str = ""
    vendor: str = ""
    lead_time_label: str = ""
    required_qty: float = 0
    available_qty: float = 0
    to_purchase_qty: float = 0


class RecommendationCustomRequest(BaseModel):
    rows: List[RecommendationRowIn]


def _custom_recommendation_rows(payload: RecommendationCustomRequest):
    columns = ["Item Code", "Description", "Vendor", "Lead Time", "Required Qty", "Available Qty", "To Purchase"]
    rows = [
        [
            r.item_code,
            r.description,
            r.vendor or "--",
            r.lead_time_label or "--",
            r.required_qty,
            r.available_qty,
            r.to_purchase_qty,
        ]
        for r in payload.rows
    ]
    return columns, rows


@router.post("/purchase-recommendations/custom.pdf")
def recommendations_custom_pdf(
    payload: RecommendationCustomRequest, _: User = Depends(get_current_user)
):
    columns, rows = _custom_recommendation_rows(payload)
    pdf = generate_report_pdf("Auto Purchase Recommendation", columns, rows)
    return _stream(pdf, PDF_MEDIA, "purchase_recommendations.pdf")


@router.post("/purchase-recommendations/custom.xlsx")
def recommendations_custom_excel(
    payload: RecommendationCustomRequest, _: User = Depends(get_current_user)
):
    columns, rows = _custom_recommendation_rows(payload)
    excel = generate_report_excel("Auto Purchase Recommendation", columns, rows)
    return _stream(excel, XLSX_MEDIA, "purchase_recommendations.xlsx")


def _format_currency(value: float) -> str:
    return f"Rs. {value:,.2f}"


def _bom_check_data(db: Session, bom_id: int):
    bom_header = db.query(BomHeader).filter(BomHeader.id == bom_id).first()
    if not bom_header:
        raise HTTPException(status_code=404, detail="BOM not found")
    result = run_bom_check(db, bom_header, create_requisitions=False)
    columns = [
        "Item Code",
        "Description",
        "Required Qty",
        "Available Qty",
        "Rate",
        "Stock Value",
        "Status",
        "Shortage Qty",
        "Amount to Buy",
    ]
    rows = [
        [
            r.item_code,
            r.description,
            r.required_qty,
            r.available_qty,
            r.rate,
            r.available_value,
            r.status,
            r.shortage_qty,
            r.shortage_value,
        ]
        for r in result.rows
    ]
    meta = {
        "Project": bom_header.project_name,
        "Generated On": result.generated_at.strftime("%d %b %Y, %I:%M %p"),
    }
    summary = [
        ("Total Stock Value in Factory", _format_currency(result.summary.total_stock_value)),
        ("Total Purchase Amount Required", _format_currency(result.summary.total_purchase_value)),
    ]
    return bom_header.project_name, columns, rows, meta, summary


@router.get("/bom-check/{bom_id}.pdf")
def bom_check_pdf(bom_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    project_name, columns, rows, meta, summary = _bom_check_data(db, bom_id)
    pdf = generate_report_pdf(
        f"BOM vs Stock Check - {project_name}", columns, rows, meta=meta, summary=summary
    )
    return _stream(pdf, PDF_MEDIA, f"bom_check_{bom_id}.pdf")


@router.get("/bom-check/{bom_id}.xlsx")
def bom_check_excel(bom_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    project_name, columns, rows, meta, summary = _bom_check_data(db, bom_id)
    excel = generate_report_excel(
        f"BOM vs Stock Check - {project_name}", columns, rows, meta=meta, summary=summary
    )
    return _stream(excel, XLSX_MEDIA, f"bom_check_{bom_id}.xlsx")


def _allocation_rows(db: Session, allocation_id: int):
    allocation = db.query(ProjectAllocation).filter(ProjectAllocation.id == allocation_id).first()
    if not allocation:
        raise HTTPException(status_code=404, detail="Allocation not found")
    columns = ["Item Code", "Description", "Qty Allocated"]
    rows = [[ai.item.item_code, ai.item.description, ai.qty_allocated] for ai in allocation.items]
    return allocation.project.name, columns, rows


@router.get("/allocations/{allocation_id}.pdf")
def allocation_pdf(allocation_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    project_name, columns, rows = _allocation_rows(db, allocation_id)
    pdf = generate_report_pdf(f"Project Allocation - {project_name}", columns, rows)
    return _stream(pdf, PDF_MEDIA, f"allocation_{allocation_id}.pdf")


@router.get("/allocations/{allocation_id}.xlsx")
def allocation_excel(allocation_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    project_name, columns, rows = _allocation_rows(db, allocation_id)
    excel = generate_report_excel(f"Project Allocation - {project_name}", columns, rows)
    return _stream(excel, XLSX_MEDIA, f"allocation_{allocation_id}.xlsx")


class LabelItemRequest(BaseModel):
    item_id: int
    qty: int = 1


class LabelSheetRequest(BaseModel):
    items: List[LabelItemRequest]
    kind: str = "barcode"


@router.post("/labels.pdf")
def labels_pdf(
    payload: LabelSheetRequest, db: Session = Depends(get_db), _: User = Depends(get_current_user)
):
    item_ids = [i.item_id for i in payload.items]
    items_by_id = {item.id: item for item in db.query(Item).filter(Item.id.in_(item_ids)).all()}

    entries = []
    for line in payload.items:
        item = items_by_id.get(line.item_id)
        if not item:
            continue
        symbol_text = (item.qr_code if payload.kind == "qr" else item.barcode) or item.item_code
        for _copy in range(max(1, line.qty)):
            entries.append(
                {
                    "item_code": item.item_code,
                    "description": item.description,
                    "rate": item.rate,
                    "symbol_text": symbol_text,
                }
            )

    if not entries:
        raise HTTPException(status_code=400, detail="No valid items to print")

    pdf = generate_label_sheet_pdf(entries, kind=payload.kind)
    return _stream(pdf, PDF_MEDIA, "item_labels.pdf")


class LabelPreviewItem(BaseModel):
    item_code: str
    description: str = ""
    rate: float = 0
    qty: int = 1
    date: str = ""


class LabelPreviewRequest(BaseModel):
    items: List[LabelPreviewItem]
    kind: str = "barcode"


@router.post("/labels/preview.pdf")
def labels_preview_pdf(
    payload: LabelPreviewRequest, db: Session = Depends(get_db), _: User = Depends(get_current_user)
):
    """Labels for items on the invoice/Excel upload review screens, before the
    upload is confirmed. Uses each item's real barcode/QR if it already exists
    in Inventory Master (same identity used everywhere else in the app), or the
    standard MEP-<CODE> identity for brand-new items not yet created."""
    entries = []
    for line in payload.items:
        item_code = line.item_code.strip()
        if not item_code:
            continue
        existing = db.query(Item).filter(func.upper(Item.item_code) == item_code.upper()).first()
        if existing:
            symbol_text = (existing.qr_code if payload.kind == "qr" else existing.barcode) or make_item_identity(
                item_code
            )
        else:
            symbol_text = make_item_identity(item_code)
        for _copy in range(max(1, line.qty)):
            entries.append(
                {
                    "item_code": item_code,
                    "description": line.description,
                    "rate": line.rate,
                    "symbol_text": symbol_text,
                    "date": line.date,
                }
            )

    if not entries:
        raise HTTPException(status_code=400, detail="No valid items to print")

    pdf = generate_label_sheet_pdf(entries, kind=payload.kind)
    return _stream(pdf, PDF_MEDIA, "batch_labels.pdf")
