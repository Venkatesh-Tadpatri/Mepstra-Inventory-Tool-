from datetime import datetime

from sqlalchemy.orm import Session

from app.models.bom import BomHeader
from app.models.inventory import Item
from app.models.purchase import PurchaseRequisition, RequisitionStatus
from app.schemas.bom import BomCheckResult, BomCheckRow, BomCheckSummary
from app.services.inventory_helpers import derive_status, get_available_qty


def run_bom_check(db: Session, bom_header: BomHeader, create_requisitions: bool = True) -> BomCheckResult:
    rows = []

    for bom_item in bom_header.items:
        item = db.query(Item).filter(Item.item_code == bom_item.item_code).first()

        if item is None:
            available_qty = 0.0
            status = "Out of Stock"
            description = bom_item.description or bom_item.item_code
            reorder_level = 0.0
            rate = 0.0
        else:
            available_qty = get_available_qty(db, item.id)
            status = derive_status(available_qty, item.reorder_level)
            description = item.description
            reorder_level = item.reorder_level
            rate = item.rate

        shortage_qty = max(bom_item.required_qty - available_qty, 0)

        rows.append(
            BomCheckRow(
                item_code=bom_item.item_code,
                description=description,
                required_qty=bom_item.required_qty,
                available_qty=available_qty,
                status=status,
                shortage_qty=shortage_qty,
                rate=rate,
                available_value=round(rate * available_qty, 2),
                shortage_value=round(rate * shortage_qty, 2),
                category=bom_item.category,
            )
        )

        if create_requisitions and shortage_qty > 0 and item is not None:
            existing = (
                db.query(PurchaseRequisition)
                .filter(
                    PurchaseRequisition.item_id == item.id,
                    PurchaseRequisition.source_bom_header_id == bom_header.id,
                    PurchaseRequisition.status == RequisitionStatus.OPEN,
                )
                .first()
            )
            if existing:
                existing.required_qty = bom_item.required_qty
                existing.available_qty = available_qty
                existing.to_purchase_qty = shortage_qty
            else:
                db.add(
                    PurchaseRequisition(
                        item_id=item.id,
                        required_qty=bom_item.required_qty,
                        available_qty=available_qty,
                        to_purchase_qty=shortage_qty,
                        status=RequisitionStatus.OPEN,
                        source_bom_header_id=bom_header.id,
                    )
                )

    if create_requisitions:
        db.commit()

    summary = BomCheckSummary(
        total_items=len(rows),
        available_items=sum(1 for r in rows if r.status == "Available"),
        shortage_items=sum(1 for r in rows if r.status == "Shortage"),
        out_of_stock_items=sum(1 for r in rows if r.status == "Out of Stock"),
        total_stock_value=round(sum(r.available_value for r in rows), 2),
        total_purchase_value=round(sum(r.shortage_value for r in rows), 2),
    )

    return BomCheckResult(
        bom_header_id=bom_header.id,
        project_name=bom_header.project_name,
        generated_at=datetime.utcnow(),
        rows=rows,
        summary=summary,
    )
