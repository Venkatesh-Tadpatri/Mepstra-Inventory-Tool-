from collections import defaultdict
from datetime import date
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, get_db, require_role
from app.models.inventory import Item, ItemStock, Location, StockTransaction, TransactionType
from app.models.purchase import (
    PurchaseOrder,
    PurchaseOrderItem,
    PurchaseOrderStatus,
    PurchaseRequisition,
    RequisitionStatus,
    Vendor,
    VendorMaterial,
)
from app.models.user import User, UserRole
from app.schemas.purchase import (
    MaterialLookupOut,
    PurchaseOrderCreate,
    PurchaseOrderOut,
    PurchaseOrderStatusUpdate,
    PurchaseRequisitionOut,
    RegisteredVendorOut,
    RequisitionVendorUpdate,
    VendorMaterialOut,
    VendorRegisterRequest,
    VendorSuggestionOut,
)
from app.services.inventory_helpers import bucket_lead_time, compute_lead_time_days, generate_batch_code

router = APIRouter(prefix="/api/purchase", tags=["Purchase"])

PURCHASE_ROLES = (UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.PURCHASE)


def _serialize_requisition(db: Session, req: PurchaseRequisition) -> dict:
    lead_time_label = None
    if req.selected_vendor:
        lead_time_label = bucket_lead_time(compute_lead_time_days(db, req.selected_vendor, req.item_id))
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
        "selected_vendor": req.selected_vendor,
        "lead_time_label": lead_time_label,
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
    return [_serialize_requisition(db, r) for r in reqs]


@router.put("/recommendations/{req_id}/vendor", response_model=PurchaseRequisitionOut)
def set_requisition_vendor(
    req_id: int,
    payload: RequisitionVendorUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    req = db.query(PurchaseRequisition).filter(PurchaseRequisition.id == req_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Purchase requisition not found")
    req.selected_vendor = payload.vendor.strip()
    db.commit()
    db.refresh(req)
    return _serialize_requisition(db, req)


@router.get("/orders", response_model=List[PurchaseOrderOut])
def list_orders(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    orders = db.query(PurchaseOrder).order_by(PurchaseOrder.created_at.desc()).all()
    return [_serialize_po(po) for po in orders]


@router.get("/vendor-suggestions", response_model=List[VendorSuggestionOut])
def get_vendor_suggestions(
    item_id: int | None = None,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    query = db.query(StockTransaction).filter(
        StockTransaction.type == TransactionType.IN,
        StockTransaction.supplier.isnot(None),
        StockTransaction.supplier != "",
    )
    if item_id is not None:
        query = query.filter(StockTransaction.item_id == item_id)
    rows = query.order_by(StockTransaction.created_at.desc()).all()

    vendors = defaultdict(lambda: {"frequency": 0, "qty": 0.0, "last": None, "price": 0.0})
    for row in rows:
        data = vendors[row.supplier]
        data["frequency"] += 1
        data["qty"] += row.qty
        if not data["last"] or row.created_at > data["last"]:
            data["last"] = row.created_at
            data["price"] = row.unit_rate or row.item.rate or 0

    suggestions = []
    for vendor, data in vendors.items():
        if not data["last"]:
            continue
        avg_lead_time = compute_lead_time_days(db, vendor, item_id)
        suggestions.append(
            VendorSuggestionOut(
                vendor=vendor,
                previous_purchase_price=round(data["price"], 2),
                last_purchase_date=data["last"],
                lead_time_days=round(avg_lead_time) if avg_lead_time is not None else None,
                lead_time_label=bucket_lead_time(avg_lead_time),
                vendor_rating=4.0,
                purchase_frequency=data["frequency"],
                total_qty=round(data["qty"], 2),
            )
        )
    suggestions.sort(key=lambda row: (row.purchase_frequency, row.last_purchase_date), reverse=True)
    return suggestions


def _material_lookup(db: Session, material_name: str) -> MaterialLookupOut:
    name = material_name.strip()
    if not name:
        return MaterialLookupOut(found=False)

    item = db.query(Item).filter(func.upper(Item.item_code) == name.upper()).first()
    if not item:
        item = db.query(Item).filter(Item.item_code.ilike(f"%{name}%")).first()
    if not item:
        return MaterialLookupOut(found=False)

    last_txn = (
        db.query(StockTransaction)
        .filter(StockTransaction.item_id == item.id, StockTransaction.type == TransactionType.IN)
        .order_by(StockTransaction.created_at.desc())
        .first()
    )
    return MaterialLookupOut(
        found=True,
        item_code=item.item_code,
        description=item.description,
        last_price=(last_txn.unit_rate if last_txn and last_txn.unit_rate else item.rate),
        last_purchase_date=last_txn.created_at if last_txn else None,
        last_qty=last_txn.qty if last_txn else None,
    )


@router.get("/material-lookup", response_model=MaterialLookupOut)
def lookup_material(
    q: str,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    """Reference info shown while registering a vendor's materials - the last price,
    date and quantity that material was actually bought at, regardless of vendor."""
    return _material_lookup(db, q)


def _serialize_registered_vendor(db: Session, vendor: Vendor) -> RegisteredVendorOut:
    materials = []
    for vm in vendor.materials:
        lookup = _material_lookup(db, vm.material_name)
        materials.append(
            VendorMaterialOut(
                material_name=vm.material_name,
                last_price=lookup.last_price,
                last_purchase_date=lookup.last_purchase_date,
                last_qty=lookup.last_qty,
            )
        )
    return RegisteredVendorOut(
        id=vendor.id,
        name=vendor.name,
        location=vendor.location,
        created_at=vendor.created_at,
        materials=materials,
    )


@router.get("/vendors/registered", response_model=List[RegisteredVendorOut])
def list_registered_vendors(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    vendors = db.query(Vendor).order_by(Vendor.name).all()
    return [_serialize_registered_vendor(db, v) for v in vendors]


@router.post("/vendors/register", response_model=RegisteredVendorOut, status_code=201)
def register_vendor(
    payload: VendorRegisterRequest,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    if db.query(Vendor).filter(func.upper(Vendor.name) == payload.name.strip().upper()).first():
        raise HTTPException(status_code=400, detail="A vendor with this name already exists")

    vendor = Vendor(name=payload.name.strip(), location=(payload.location or "").strip() or None)
    db.add(vendor)
    db.flush()
    for material_name in payload.materials:
        if material_name.strip():
            db.add(VendorMaterial(vendor_id=vendor.id, material_name=material_name.strip()))
    db.commit()
    db.refresh(vendor)
    return _serialize_registered_vendor(db, vendor)


@router.delete("/vendors/registered/{vendor_id}", status_code=204)
def delete_registered_vendor(
    vendor_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    vendor = db.query(Vendor).filter(Vendor.id == vendor_id).first()
    if not vendor:
        raise HTTPException(status_code=404, detail="Vendor not found")
    db.delete(vendor)
    db.commit()
    return None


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
                    po_number=po.po_number,
                    po_id=po.id,
                    supplier=po.supplier,
                    unit_rate=poi.rate,
                    payment_status="PENDING",
                    batch=generate_batch_code(poi.item.item_code, date.today()),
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
