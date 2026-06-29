from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, get_db, require_role
from app.models.inventory import Item, ItemStock, Location, StockTransaction, TransactionType
from app.models.purchase import (
    PurchaseOrder,
    PurchaseOrderItem,
    PurchaseOrderStatus,
    PurchaseRequisition,
    RequisitionStatus,
)
from app.models.user import User, UserRole
from app.schemas.purchase import (
    PurchaseOrderCreate,
    PurchaseOrderOut,
    PurchaseOrderStatusUpdate,
    PurchaseRequisitionOut,
)

router = APIRouter(prefix="/api/purchase", tags=["Purchase"])

PURCHASE_ROLES = (UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.PURCHASE)


def _serialize_requisition(req: PurchaseRequisition) -> dict:
    return {
        "id": req.id,
        "item_id": req.item_id,
        "item_code": req.item.item_code,
        "description": req.item.description,
        "required_qty": req.required_qty,
        "available_qty": req.available_qty,
        "to_purchase_qty": req.to_purchase_qty,
        "status": req.status,
        "created_at": req.created_at,
    }


def _serialize_po(po: PurchaseOrder) -> dict:
    return {
        "id": po.id,
        "po_number": po.po_number,
        "supplier": po.supplier,
        "status": po.status,
        "created_at": po.created_at,
        "items": [
            {
                "item_id": poi.item_id,
                "item_code": poi.item.item_code,
                "description": poi.item.description,
                "qty": poi.qty,
                "rate": poi.rate,
            }
            for poi in po.items
        ],
    }


@router.get("/recommendations", response_model=List[PurchaseRequisitionOut])
def list_recommendations(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    reqs = (
        db.query(PurchaseRequisition)
        .filter(PurchaseRequisition.status == RequisitionStatus.OPEN)
        .order_by(PurchaseRequisition.created_at.desc())
        .all()
    )
    return [_serialize_requisition(r) for r in reqs]


@router.get("/orders", response_model=List[PurchaseOrderOut])
def list_orders(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    orders = db.query(PurchaseOrder).order_by(PurchaseOrder.created_at.desc()).all()
    return [_serialize_po(po) for po in orders]


@router.post("/orders", response_model=PurchaseOrderOut, status_code=201)
def create_order(
    payload: PurchaseOrderCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(*PURCHASE_ROLES)),
):
    if db.query(PurchaseOrder).filter(PurchaseOrder.po_number == payload.po_number).first():
        raise HTTPException(status_code=400, detail="PO number already exists")

    po = PurchaseOrder(
        po_number=payload.po_number, supplier=payload.supplier, created_by=current_user.id
    )
    db.add(po)
    db.flush()

    for line in payload.items:
        item = db.query(Item).filter(Item.id == line.item_id).first()
        if not item:
            raise HTTPException(status_code=404, detail=f"Item id {line.item_id} not found")
        db.add(PurchaseOrderItem(po_id=po.id, item_id=line.item_id, qty=line.qty, rate=line.rate))

    requisitions = (
        db.query(PurchaseRequisition)
        .filter(
            PurchaseRequisition.item_id.in_([line.item_id for line in payload.items]),
            PurchaseRequisition.status == RequisitionStatus.OPEN,
        )
        .all()
    )
    for req in requisitions:
        req.status = RequisitionStatus.ORDERED

    db.commit()
    db.refresh(po)
    return _serialize_po(po)


@router.put("/orders/{po_id}/status", response_model=PurchaseOrderOut)
def update_order_status(
    po_id: int,
    payload: PurchaseOrderStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(*PURCHASE_ROLES)),
):
    po = db.query(PurchaseOrder).filter(PurchaseOrder.id == po_id).first()
    if not po:
        raise HTTPException(status_code=404, detail="Purchase order not found")

    was_received = po.status == PurchaseOrderStatus.RECEIVED
    po.status = payload.status

    if payload.status == PurchaseOrderStatus.RECEIVED and not was_received:
        location = db.query(Location).order_by(Location.id).first()
        if not location:
            raise HTTPException(status_code=400, detail="No location exists to receive stock into")

        for poi in po.items:
            stock_row = (
                db.query(ItemStock)
                .filter(ItemStock.item_id == poi.item_id, ItemStock.location_id == location.id)
                .first()
            )
            if not stock_row:
                stock_row = ItemStock(item_id=poi.item_id, location_id=location.id, quantity=0)
                db.add(stock_row)
                db.flush()
            stock_row.quantity += poi.qty

            db.add(
                StockTransaction(
                    item_id=poi.item_id,
                    location_id=location.id,
                    type=TransactionType.IN,
                    qty=poi.qty,
                    reference=f"PO {po.po_number} received",
                    supplier=po.supplier,
                    created_by=current_user.id,
                )
            )

        requisitions = (
            db.query(PurchaseRequisition)
            .filter(
                PurchaseRequisition.item_id.in_([poi.item_id for poi in po.items]),
                PurchaseRequisition.status == RequisitionStatus.ORDERED,
            )
            .all()
        )
        for req in requisitions:
            req.status = RequisitionStatus.CLOSED

    db.commit()
    db.refresh(po)
    return _serialize_po(po)
