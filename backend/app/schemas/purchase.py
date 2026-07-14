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
    selected_vendor: Optional[str] = None
    lead_time_label: Optional[str] = None

    class Config:
        from_attributes = True


class RequisitionVendorUpdate(BaseModel):
    vendor: str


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


class VendorSuggestionOut(BaseModel):
    vendor: str
    previous_purchase_price: float
    last_purchase_date: datetime
    lead_time_days: Optional[int] = None
    lead_time_label: str = "Not enough data"
    vendor_rating: float = 4.0
    purchase_frequency: int
    total_qty: float


class MaterialLookupOut(BaseModel):
    found: bool
    item_code: Optional[str] = None
    description: Optional[str] = None
    last_price: Optional[float] = None
    last_purchase_date: Optional[datetime] = None
    last_qty: Optional[float] = None


class VendorRegisterRequest(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    location: Optional[str] = None
    materials: List[str] = []


class VendorMaterialOut(BaseModel):
    material_name: str
    last_price: Optional[float] = None
    last_purchase_date: Optional[datetime] = None
    last_qty: Optional[float] = None


class RegisteredVendorOut(BaseModel):
    id: int
    name: str
    location: Optional[str] = None
    created_at: datetime
    materials: List[VendorMaterialOut] = []
