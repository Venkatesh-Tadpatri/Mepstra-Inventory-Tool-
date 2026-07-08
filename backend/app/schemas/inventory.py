from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field, field_validator

from app.models.inventory import TransactionType

DESCRIPTION_MAX_LENGTH = 1000


def _truncate_description(value: Optional[str]) -> Optional[str]:
    if value and len(value) > DESCRIPTION_MAX_LENGTH:
        return value[:DESCRIPTION_MAX_LENGTH]
    return value


class LocationCreate(BaseModel):
    name: str = Field(min_length=2, max_length=150)


class LocationOut(BaseModel):
    id: int
    name: str

    class Config:
        from_attributes = True


class ItemCreate(BaseModel):
    item_code: str = Field(min_length=1, max_length=80)
    description: str = Field(min_length=1)
    uom: str = "Nos"
    rate: float = 0
    reorder_level: float = 0
    barcode: Optional[str] = None
    brand: Optional[str] = None

    _truncate_description = field_validator("description")(_truncate_description)


class ItemUpdate(BaseModel):
    description: Optional[str] = None
    uom: Optional[str] = None
    rate: Optional[float] = None
    reorder_level: Optional[float] = None
    barcode: Optional[str] = None
    brand: Optional[str] = None

    _truncate_description = field_validator("description")(_truncate_description)


class ItemOut(BaseModel):
    id: int
    item_code: str
    description: str
    uom: str
    rate: float
    reorder_level: float
    barcode: Optional[str] = None
    brand: Optional[str] = None
    available_qty: float = 0
    status: str = "Available"

    class Config:
        from_attributes = True


class InvoiceItemIn(BaseModel):
    part_number: str = Field(min_length=1, max_length=80)
    description: str = ""
    qty: float = 0
    rate: float = 0
    brand: Optional[str] = None

    _truncate_description = field_validator("description")(_truncate_description)


class InvoiceConfirmRequest(BaseModel):
    location_id: int
    vendor: Optional[str] = None
    invoice_no: Optional[str] = None
    items: list[InvoiceItemIn]


class ExcelItemIn(BaseModel):
    item_code: str = Field(min_length=1, max_length=80)
    description: str = ""
    uom: str = "Nos"
    rate: float = 0
    reorder_level: float = 0
    barcode: Optional[str] = None
    brand: Optional[str] = None

    _truncate_description = field_validator("description")(_truncate_description)


class ExcelConfirmRequest(BaseModel):
    items: list[ExcelItemIn]


class UploadDocumentOut(BaseModel):
    id: int
    doc_type: str
    file_name: str
    vendor: Optional[str] = None
    invoice_no: Optional[str] = None
    items_count: int
    created_count: int
    updated_count: int
    uploaded_by_name: Optional[str] = None
    uploaded_at: datetime

    class Config:
        from_attributes = True


class StockTransactionCreate(BaseModel):
    item_id: int
    location_id: int
    type: TransactionType
    qty: float = Field(gt=0)
    reference: Optional[str] = None
    batch: Optional[str] = None
    supplier: Optional[str] = None


class StockTransactionOut(BaseModel):
    id: int
    item_id: int
    location_id: int
    type: TransactionType
    qty: float
    reference: Optional[str] = None
    batch: Optional[str] = None
    supplier: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class PurchaseInvoiceRef(BaseModel):
    id: int
    file_name: str
    invoice_no: Optional[str] = None
    uploaded_at: datetime


class PurchaseVendorSummary(BaseModel):
    vendor: str
    invoices_count: int
    items_qty: float
    total_amount: float
    last_purchase_at: datetime
    invoices: list[PurchaseInvoiceRef] = []


class PurchaseSummaryOut(BaseModel):
    total_amount: float
    total_qty: float
    total_invoices: int
    vendors: list[PurchaseVendorSummary]
