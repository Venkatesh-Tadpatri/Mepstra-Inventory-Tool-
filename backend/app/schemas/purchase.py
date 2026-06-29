from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field

from app.models.purchase import PurchaseOrderStatus, RequisitionStatus


class PurchaseRequisitionOut(BaseModel):
    id: int
    item_id: int
    item_code: str
    description: str
    required_qty: float
    available_qty: float
    to_purchase_qty: float
    status: RequisitionStatus
    created_at: datetime

    class Config:
        from_attributes = True


class PurchaseOrderItemCreate(BaseModel):
    item_id: int
    qty: float = Field(gt=0)
    rate: float = 0


class PurchaseOrderCreate(BaseModel):
    po_number: str
    supplier: str
    items: List[PurchaseOrderItemCreate]


class PurchaseOrderItemOut(BaseModel):
    item_id: int
    item_code: str
    description: str
    qty: float
    rate: float

    class Config:
        from_attributes = True


class PurchaseOrderOut(BaseModel):
    id: int
    po_number: str
    supplier: str
    status: PurchaseOrderStatus
    created_at: datetime
    items: List[PurchaseOrderItemOut] = []

    class Config:
        from_attributes = True


class PurchaseOrderStatusUpdate(BaseModel):
    status: PurchaseOrderStatus
