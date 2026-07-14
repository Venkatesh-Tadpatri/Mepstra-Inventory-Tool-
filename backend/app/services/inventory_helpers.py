import hashlib
from datetime import date as date_
from typing import Optional

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.inventory import Item, ItemStock, StockTransaction, TransactionType
from app.models.project import ProjectAllocationItem
from app.models.purchase import PurchaseOrder

STATUS_AVAILABLE = "Available"
STATUS_SHORTAGE = "Shortage"
STATUS_OUT_OF_STOCK = "Out of Stock"


def generate_batch_code(item_code: str, received_on: date_) -> str:
    """Batch/lot code for a stock-in event, encoding the receipt date so it's
    readable straight off the printed barcode (e.g. CT100/5-20260710)."""
    return f"{item_code.strip().upper()}-{received_on:%Y%m%d}"


def get_available_qty(db: Session, item_id: int) -> float:
    total = (
        db.query(func.coalesce(func.sum(ItemStock.quantity), 0.0))
        .filter(ItemStock.item_id == item_id)
        .scalar()
    )
    return float(total or 0)


def get_available_qty_map(db: Session) -> dict:
    rows = (
        db.query(ItemStock.item_id, func.coalesce(func.sum(ItemStock.quantity), 0.0))
        .group_by(ItemStock.item_id)
        .all()
    )
    return {item_id: float(qty or 0) for item_id, qty in rows}


def get_allocated_qty_map(db: Session) -> dict:
    rows = (
        db.query(ProjectAllocationItem.item_id, func.coalesce(func.sum(ProjectAllocationItem.qty_allocated), 0.0))
        .group_by(ProjectAllocationItem.item_id)
        .all()
    )
    return {item_id: float(qty or 0) for item_id, qty in rows}


def make_item_identity(item_code: str) -> str:
    """Short, fixed-length barcode identity, independent of item_code length.
    Long part numbers (common with Siemens/European codes) made Code128 barcodes
    unreadably dense when the full code was embedded directly - this stays a
    constant ~11 characters no matter how long item_code is, while remaining
    deterministic so the same item_code always maps to the same barcode."""
    normalized = item_code.strip().upper()
    digest = hashlib.sha1(normalized.encode("utf-8")).hexdigest()[:8].upper()
    return f"MEP{digest}"


LEAD_TIME_READY = "Ready Stock"
LEAD_TIME_WEEK = "1 Week"
LEAD_TIME_FORTNIGHT = "15 Days"
LEAD_TIME_MONTH = "1 Month"
LEAD_TIME_LONG = "Over 1 Month"
LEAD_TIME_UNKNOWN = "Not enough data"


def compute_lead_time_days(db: Session, supplier: str, item_id: Optional[int] = None) -> Optional[float]:
    """Average days between a PO's creation and the stock-in transaction that received it,
    for a given vendor. Only counts receipts explicitly linked back to a PO via po_id —
    receipts recorded outside the PO flow (e.g. direct invoice upload) carry no such link."""
    query = (
        db.query(StockTransaction.created_at, PurchaseOrder.created_at)
        .join(PurchaseOrder, StockTransaction.po_id == PurchaseOrder.id)
        .filter(
            StockTransaction.type == TransactionType.IN,
            StockTransaction.po_id.isnot(None),
            func.upper(StockTransaction.supplier) == supplier.strip().upper(),
        )
    )
    if item_id is not None:
        query = query.filter(StockTransaction.item_id == item_id)

    diffs = [
        (received - ordered).total_seconds() / 86400
        for received, ordered in query.all()
        if received and ordered
    ]
    if not diffs:
        return None
    return sum(diffs) / len(diffs)


def bucket_lead_time(avg_days: Optional[float]) -> str:
    if avg_days is None:
        return LEAD_TIME_UNKNOWN
    if avg_days <= 1:
        return LEAD_TIME_READY
    if avg_days <= 7:
        return LEAD_TIME_WEEK
    if avg_days <= 15:
        return LEAD_TIME_FORTNIGHT
    if avg_days <= 30:
        return LEAD_TIME_MONTH
    return LEAD_TIME_LONG


def derive_status(available_qty: float, reorder_level: float) -> str:
    if available_qty <= 0:
        return STATUS_OUT_OF_STOCK
    if available_qty <= reorder_level:
        return STATUS_SHORTAGE
    return STATUS_AVAILABLE


def item_with_status(db: Session, item: Item) -> dict:
    available_qty = get_available_qty(db, item.id)
    return {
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
        "item_type": item.item_type or "STANDARD",
        "is_fabricated": item.is_fabricated,
        "parent_item_id": item.parent_item_id,
        "available_qty": available_qty,
        "reserved_qty": 0,
        "allocated_qty": get_allocated_qty_map(db).get(item.id, 0.0),
        "status": derive_status(available_qty, item.reorder_level),
    }


def add_stock_in(
    db: Session,
    item_id: int,
    location_id: int,
    qty: float,
    reference: Optional[str] = None,
    supplier: Optional[str] = None,
    created_by: Optional[int] = None,
    batch: Optional[str] = None,
    manufacturing_date=None,
    expiry_date=None,
    purchase_date=None,
    invoice_no: Optional[str] = None,
    invoice_date=None,
    po_number: Optional[str] = None,
    payment_status: str = "PENDING",
    unit_rate: float = 0,
    received_by: Optional[str] = None,
) -> StockTransaction:
    stock_row = (
        db.query(ItemStock)
        .filter(ItemStock.item_id == item_id, ItemStock.location_id == location_id)
        .first()
    )
    if not stock_row:
        stock_row = ItemStock(item_id=item_id, location_id=location_id, quantity=0)
        db.add(stock_row)
        db.flush()

    stock_row.quantity += qty

    transaction = StockTransaction(
        item_id=item_id,
        location_id=location_id,
        type=TransactionType.IN,
        qty=qty,
        reference=reference,
        batch=batch,
        manufacturing_date=manufacturing_date,
        expiry_date=expiry_date,
        purchase_date=purchase_date,
        invoice_no=invoice_no or reference,
        invoice_date=invoice_date,
        po_number=po_number,
        payment_status=payment_status,
        supplier=supplier,
        unit_rate=unit_rate,
        received_by=received_by,
        created_by=created_by,
    )
    db.add(transaction)
    return transaction
