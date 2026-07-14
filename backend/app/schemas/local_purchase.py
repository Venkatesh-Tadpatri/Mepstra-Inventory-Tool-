from datetime import date
from typing import Optional

from pydantic import BaseModel, Field, field_validator

from app.schemas.inventory import _truncate_description


class LocalPurchaseItemIn(BaseModel):
    material_name: str = Field(min_length=1, max_length=80)
    description: str = ""
    qty: float = 0
    rate: float = 0
    brand: Optional[str] = None
    commodity: Optional[str] = None

    _truncate_description = field_validator("description")(_truncate_description)


class LocalPurchaseConfirmRequest(BaseModel):
    location_id: int
    vendor: Optional[str] = None
    vendor_location: Optional[str] = None
    purchase_date: Optional[date] = None
    payment_status: str = "PAID"
    paid_amount: float = 0
    items: list[LocalPurchaseItemIn]
