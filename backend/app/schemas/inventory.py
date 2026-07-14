from datetime import date, datetime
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
    qr_code: Optional[str] = None
    brand: Optional[str] = None
    commodity: Optional[str] = None
    item_type: str = "STANDARD"
    is_fabricated: bool = False
    parent_item_id: Optional[int] = None

    _truncate_description = field_validator("description")(_truncate_description)


class ItemUpdate(BaseModel):
    description: Optional[str] = None
    uom: Optional[str] = None
    rate: Optional[float] = None
    reorder_level: Optional[float] = None
    barcode: Optional[str] = None
    qr_code: Optional[str] = None
    brand: Optional[str] = None
    commodity: Optional[str] = None
    item_type: Optional[str] = None
    is_fabricated: Optional[bool] = None
    parent_item_id: Optional[int] = None

    _truncate_description = field_validator("description")(_truncate_description)


class ItemOut(BaseModel):
    id: int
    item_code: str
    description: str
    uom: str
    rate: float
    reorder_level: float
    barcode: Optional[str] = None
    qr_code: Optional[str] = None
    brand: Optional[str] = None
    commodity: Optional[str] = None
    item_type: str = "STANDARD"
    is_fabricated: bool = False
    parent_item_id: Optional[int] = None
    available_qty: float = 0
    reserved_qty: float = 0
    allocated_qty: float = 0
    status: str = "Available"
    last_invoice_no: Optional[str] = None
    last_invoice_date: Optional[date] = None

    class Config:
        from_attributes = True


class InvoiceItemIn(BaseModel):
    part_number: str = Field(min_length=1, max_length=80)
    description: str = ""
    qty: float = 0
    rate: float = 0
    brand: Optional[str] = None
    commodity: Optional[str] = None
    batch: Optional[str] = None
    manufacturing_date: Optional[date] = None
    expiry_date: Optional[date] = None

    _truncate_description = field_validator("description")(_truncate_description)


class InvoiceConfirmRequest(BaseModel):
    location_id: int
    vendor: Optional[str] = None
    vendor_location: Optional[str] = None
    invoice_no: Optional[str] = None
    invoice_date: Optional[date] = None
    po_number: Optional[str] = None
    payment_status: str = "PENDING"
    credit_period_days: int = 0
    paid_amount: float = 0
    total_amount: Optional[float] = None
    items: list[InvoiceItemIn]


class ExcelItemIn(BaseModel):
    item_code: str = Field(min_length=1, max_length=80)
    description: str = ""
    uom: str = "Nos"
    rate: float = 0
    reorder_level: float = 0
    barcode: Optional[str] = None
    qr_code: Optional[str] = None
    brand: Optional[str] = None
    commodity: Optional[str] = None
    item_type: str = "STANDARD"
    is_fabricated: bool = False
    parent_item_id: Optional[int] = None

    _truncate_description = field_validator("description")(_truncate_description)


class ExcelConfirmRequest(BaseModel):
    items: list[ExcelItemIn]


class ManualInvoiceRequest(BaseModel):
    vendor: str = Field(min_length=1, max_length=255)
    invoice_date: date
    total_amount: float = Field(gt=0)


class FinancialInvoiceConfirmRequest(BaseModel):
    vendor: str = Field(min_length=1, max_length=255)
    invoice_no: Optional[str] = None
    invoice_date: date
    total_amount: float = Field(gt=0)


class InvoicePaymentUpdate(BaseModel):
    payment_status: str
    paid_amount: float = 0
    credit_period_days: int = 0


class UploadDocumentOut(BaseModel):
    id: int
    doc_type: str
    file_name: str
    vendor: Optional[str] = None
    invoice_no: Optional[str] = None
    invoice_date: Optional[date] = None
    po_number: Optional[str] = None
    payment_status: str = "PENDING"
    credit_period_days: int = 0
    payment_due_date: Optional[date] = None
    paid_amount: float = 0
    outstanding_amount: float = 0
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
    manufacturing_date: Optional[date] = None
    expiry_date: Optional[date] = None
    purchase_date: Optional[date] = None
    invoice_no: Optional[str] = None
    invoice_date: Optional[date] = None
    po_number: Optional[str] = None
    payment_status: str = "PENDING"
    supplier: Optional[str] = None
    unit_rate: float = 0
    authorized_person: Optional[str] = None
    requested_by: Optional[str] = None
    approved_by: Optional[str] = None
    issued_by: Optional[str] = None
    received_by: Optional[str] = None
    approval_status: str = "RECORDED"


class StockTransactionOut(BaseModel):
    id: int
    item_id: int
    location_id: int
    type: TransactionType
    qty: float
    reference: Optional[str] = None
    batch: Optional[str] = None
    manufacturing_date: Optional[date] = None
    expiry_date: Optional[date] = None
    purchase_date: Optional[date] = None
    invoice_no: Optional[str] = None
    invoice_date: Optional[date] = None
    po_number: Optional[str] = None
    payment_status: str = "PENDING"
    supplier: Optional[str] = None
    unit_rate: float = 0
    authorized_person: Optional[str] = None
    requested_by: Optional[str] = None
    approved_by: Optional[str] = None
    issued_by: Optional[str] = None
    received_by: Optional[str] = None
    approval_status: str = "RECORDED"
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


class ItemInvoiceHistoryRow(BaseModel):
    transaction_id: int
    invoice_no: Optional[str] = None
    invoice_date: Optional[date] = None
    vendor: Optional[str] = None
    po_number: Optional[str] = None
    payment_status: str = "PENDING"
    qty: float
    unit_rate: float
    amount: float
    batch: Optional[str] = None
    purchase_date: Optional[date] = None
    created_at: datetime


class AvailabilityRow(BaseModel):
    item_id: int
    item_code: str
    description: str
    commodity: Optional[str] = None
    location: str
    available_qty: float
    reserved_qty: float = 0
    allocated_qty: float = 0
    status: str


class BatchRecommendationRow(BaseModel):
    item_id: int
    item_code: str
    description: str
    batch: Optional[str] = None
    supplier: Optional[str] = None
    available_qty: float
    purchase_date: Optional[date] = None
    expiry_date: Optional[date] = None
    recommendation: str


class PriceTrendPoint(BaseModel):
    period: str
    average_rate: float
    min_rate: float
    max_rate: float
    purchase_qty: float


class VendorFinancialRow(BaseModel):
    vendor: str
    total_purchase_amount: float
    paid_amount: float
    outstanding_amount: float
    pending_invoices: int
    overdue_invoices: int
    last_purchase_at: Optional[datetime] = None
