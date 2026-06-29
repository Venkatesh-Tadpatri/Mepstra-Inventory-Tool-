from typing import List, Optional

from fastapi import HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.inventory import Item, ItemStock, Location, StockTransaction, TransactionType
from app.models.project import Project, ProjectAllocation, ProjectAllocationItem
from app.models.user import User
from app.schemas.project import AllocationCreate, AllocationUpdate
from app.services.inventory_helpers import add_stock_in, get_available_qty


def create_allocation(db: Session, payload: AllocationCreate, current_user: User) -> ProjectAllocation:
    project = db.query(Project).filter(Project.id == payload.project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    for line in payload.items:
        item = db.query(Item).filter(Item.id == line.item_id).first()
        if not item:
            raise HTTPException(status_code=404, detail=f"Item id {line.item_id} not found")
        available_qty = get_available_qty(db, item.id)
        if available_qty < line.qty_allocated:
            raise HTTPException(
                status_code=400,
                detail=f"Insufficient stock for {item.item_code}: available {available_qty}, requested {line.qty_allocated}",
            )

    allocation = ProjectAllocation(
        project_id=payload.project_id,
        allocation_date=payload.allocation_date,
        created_by=current_user.id,
    )
    db.add(allocation)
    db.flush()

    for line in payload.items:
        remaining = line.qty_allocated
        stocks = (
            db.query(ItemStock)
            .filter(ItemStock.item_id == line.item_id, ItemStock.quantity > 0)
            .order_by(ItemStock.quantity.desc())
            .all()
        )
        for stock_row in stocks:
            if remaining <= 0:
                break
            deduct = min(stock_row.quantity, remaining)
            stock_row.quantity -= deduct
            remaining -= deduct
            db.add(
                StockTransaction(
                    item_id=line.item_id,
                    location_id=stock_row.location_id,
                    type=TransactionType.OUT,
                    qty=deduct,
                    reference=f"Project Allocation #{allocation.id} - {project.name}",
                    created_by=current_user.id,
                )
            )

        db.add(
            ProjectAllocationItem(
                allocation_id=allocation.id,
                item_id=line.item_id,
                qty_allocated=line.qty_allocated,
            )
        )

    db.commit()
    db.refresh(allocation)
    return allocation


def _current_allocation_totals(db: Session, project_id: int) -> dict:
    rows = (
        db.query(ProjectAllocationItem.item_id, func.sum(ProjectAllocationItem.qty_allocated))
        .join(ProjectAllocation, ProjectAllocation.id == ProjectAllocationItem.allocation_id)
        .filter(ProjectAllocation.project_id == project_id)
        .group_by(ProjectAllocationItem.item_id)
        .all()
    )
    return {item_id: float(total or 0) for item_id, total in rows}


def get_project_allocation_summary(db: Session, project_id: int) -> List[dict]:
    totals = _current_allocation_totals(db, project_id)
    summary = []
    for item_id, qty_allocated in totals.items():
        if qty_allocated <= 0:
            continue
        item = db.query(Item).filter(Item.id == item_id).first()
        if not item:
            continue
        summary.append(
            {
                "item_id": item.id,
                "item_code": item.item_code,
                "description": item.description,
                "uom": item.uom,
                "available_qty": get_available_qty(db, item.id),
                "qty_allocated": qty_allocated,
            }
        )
    summary.sort(key=lambda row: row["item_code"])
    return summary


def update_project_allocation(
    db: Session, payload: AllocationUpdate, current_user: User
) -> Optional[ProjectAllocation]:
    project = db.query(Project).filter(Project.id == payload.project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    current_totals = _current_allocation_totals(db, payload.project_id)

    deltas = []
    for line in payload.items:
        item = db.query(Item).filter(Item.id == line.item_id).first()
        if not item:
            raise HTTPException(status_code=404, detail=f"Item id {line.item_id} not found")
        current_qty = current_totals.get(line.item_id, 0.0)
        delta = line.qty_allocated - current_qty
        if delta == 0:
            continue
        if delta > 0:
            available_qty = get_available_qty(db, item.id)
            if available_qty < delta:
                raise HTTPException(
                    status_code=400,
                    detail=(
                        f"Insufficient stock for {item.item_code}: available {available_qty}, "
                        f"requested additional {delta}"
                    ),
                )
        deltas.append((item, delta))

    if not deltas:
        return None

    allocation = ProjectAllocation(
        project_id=payload.project_id,
        allocation_date=payload.allocation_date,
        created_by=current_user.id,
    )
    db.add(allocation)
    db.flush()

    for item, delta in deltas:
        if delta > 0:
            remaining = delta
            stocks = (
                db.query(ItemStock)
                .filter(ItemStock.item_id == item.id, ItemStock.quantity > 0)
                .order_by(ItemStock.quantity.desc())
                .all()
            )
            for stock_row in stocks:
                if remaining <= 0:
                    break
                deduct = min(stock_row.quantity, remaining)
                stock_row.quantity -= deduct
                remaining -= deduct
                db.add(
                    StockTransaction(
                        item_id=item.id,
                        location_id=stock_row.location_id,
                        type=TransactionType.OUT,
                        qty=deduct,
                        reference=f"Project Allocation #{allocation.id} - {project.name}",
                        created_by=current_user.id,
                    )
                )
        else:
            return_qty = -delta
            target_stock = (
                db.query(ItemStock)
                .filter(ItemStock.item_id == item.id)
                .order_by(ItemStock.quantity.desc())
                .first()
            )
            if target_stock:
                location_id = target_stock.location_id
            else:
                default_location = db.query(Location).order_by(Location.id).first()
                if not default_location:
                    raise HTTPException(
                        status_code=400, detail="No locations configured to return stock to"
                    )
                location_id = default_location.id
            add_stock_in(
                db,
                item_id=item.id,
                location_id=location_id,
                qty=return_qty,
                reference=f"Project Allocation #{allocation.id} - {project.name} (reduced)",
                created_by=current_user.id,
            )

        db.add(
            ProjectAllocationItem(
                allocation_id=allocation.id,
                item_id=item.id,
                qty_allocated=delta,
            )
        )

    db.commit()
    db.refresh(allocation)
    return allocation
