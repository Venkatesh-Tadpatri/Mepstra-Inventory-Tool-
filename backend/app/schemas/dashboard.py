from typing import List

from pydantic import BaseModel


class StockStatusBreakdown(BaseModel):
    available_value: float
    shortage_value: float
    out_of_stock_value: float


class LowStockRow(BaseModel):
    item_code: str
    description: str
    available_qty: float


class DashboardSummary(BaseModel):
    total_items: int
    total_stock_qty: float
    inventory_value: float
    out_of_stock_items: int
    low_stock_items: int
    open_purchase_requisitions: int
    stock_status: StockStatusBreakdown
    top_low_stock_items: List[LowStockRow]
