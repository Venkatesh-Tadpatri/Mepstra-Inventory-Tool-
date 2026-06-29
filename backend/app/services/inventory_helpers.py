from typing import Optional

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.inventory import Item, ItemStock, StockTransaction, TransactionType

STATUS_AVAILABLE = "Available"
STATUS_SHORTAGE = "Shortage"
STATUS_OUT_OF_STOCK = "Out of Stock"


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
        "barcode": item.barcode,
        "brand": item.brand,
        "available_qty": available_qty,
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
        supplier=supplier,
        created_by=created_by,
    )
    db.add(transaction)
    return transaction
