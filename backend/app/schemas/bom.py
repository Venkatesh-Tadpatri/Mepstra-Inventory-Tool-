from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel


class BomItemOut(BaseModel):
    item_code: str
    description: Optional[str] = None
    required_qty: float
    category: Optional[str] = None

    class Config:
        from_attributes = True


class BomHeaderOut(BaseModel):
    id: int
    project_name: str
    file_name: Optional[str] = None
    uploaded_at: datetime
    items: List[BomItemOut] = []

    class Config:
        from_attributes = True


class BomCheckRow(BaseModel):
    item_code: str
    description: str
    required_qty: float
    available_qty: float
    status: str
    shortage_qty: float
    rate: float
    available_value: float
    shortage_value: float
    category: Optional[str] = None


class BomCheckSummary(BaseModel):
    total_items: int
    available_items: int
    shortage_items: int
    out_of_stock_items: int
    total_stock_value: float
    total_purchase_value: float


class BomCheckResult(BaseModel):
    bom_header_id: int
    project_name: str
    generated_at: datetime
    rows: List[BomCheckRow]
    summary: BomCheckSummary


class BomReportRow(BaseModel):
    bom_header_id: int
    project_name: str
    file_name: Optional[str] = None
    uploaded_at: datetime
    total_items: int
    available_items: int
    shortage_items: int
    out_of_stock_items: int
    in_stock_percentage: float
    total_stock_value: float
    total_purchase_value: float
