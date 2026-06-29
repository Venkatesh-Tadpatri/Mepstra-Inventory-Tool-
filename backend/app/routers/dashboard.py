from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, get_db
from app.models.alert import Alert
from app.models.inventory import Item
from app.models.purchase import PurchaseRequisition, RequisitionStatus
from app.models.user import User
from app.schemas.dashboard import DashboardSummary, LowStockRow, StockStatusBreakdown
from app.services.inventory_helpers import derive_status, get_available_qty_map

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get("/summary", response_model=DashboardSummary)
def get_summary(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    items = db.query(Item).all()
    qty_map = get_available_qty_map(db)

    total_items = len(items)
    total_stock_qty = 0.0
    inventory_value = 0.0
    out_of_stock_items = 0
    low_stock_items = 0
    available_value = 0.0
    shortage_value = 0.0
    out_of_stock_value = 0.0
    low_stock_rows = []

    for item in items:
        available_qty = qty_map.get(item.id, 0.0)
        status = derive_status(available_qty, item.reorder_level)
        value = available_qty * item.rate

        total_stock_qty += available_qty
        inventory_value += value

        if status == "Out of Stock":
            out_of_stock_items += 1
            out_of_stock_value += value
        elif status == "Shortage":
            low_stock_items += 1
            shortage_value += value
            low_stock_rows.append((item, available_qty))
        else:
            available_value += value

    low_stock_rows.sort(key=lambda pair: pair[1])
    top_low_stock = [
        LowStockRow(item_code=item.item_code, description=item.description, available_qty=qty)
        for item, qty in low_stock_rows[:10]
    ]

    open_requisitions = (
        db.query(PurchaseRequisition)
        .filter(PurchaseRequisition.status == RequisitionStatus.OPEN)
        .count()
    )

    return DashboardSummary(
        total_items=total_items,
        total_stock_qty=total_stock_qty,
        inventory_value=round(inventory_value, 2),
        out_of_stock_items=out_of_stock_items,
        low_stock_items=low_stock_items,
        open_purchase_requisitions=open_requisitions,
        stock_status=StockStatusBreakdown(
            available_value=round(available_value, 2),
            shortage_value=round(shortage_value, 2),
            out_of_stock_value=round(out_of_stock_value, 2),
        ),
        top_low_stock_items=top_low_stock,
    )


@router.get("/alerts")
def get_alerts(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    alerts = (
        db.query(Alert)
        .filter(Alert.is_resolved.is_(False))
        .order_by(Alert.created_at.desc())
        .limit(50)
        .all()
    )
    return [
        {
            "id": a.id,
            "item_id": a.item_id,
            "item_code": a.item.item_code,
            "type": a.type,
            "message": a.message,
            "created_at": a.created_at,
        }
        for a in alerts
    ]
