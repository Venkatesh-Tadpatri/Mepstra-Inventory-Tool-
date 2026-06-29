from datetime import date, datetime
from typing import List

from pydantic import BaseModel, Field


class ProjectCreate(BaseModel):
    name: str = Field(min_length=2, max_length=200)


class ProjectOut(BaseModel):
    id: int
    name: str
    created_at: datetime

    class Config:
        from_attributes = True


class AllocationItemCreate(BaseModel):
    item_id: int
    qty_allocated: float = Field(gt=0)


class AllocationCreate(BaseModel):
    project_id: int
    allocation_date: date
    items: List[AllocationItemCreate]


class AllocationItemOut(BaseModel):
    item_id: int
    item_code: str
    description: str
    qty_allocated: float

    class Config:
        from_attributes = True


class AllocationOut(BaseModel):
    id: int
    project_id: int
    project_name: str
    allocation_date: date
    created_at: datetime
    items: List[AllocationItemOut] = []

    class Config:
        from_attributes = True


class ProjectAllocationSummaryItem(BaseModel):
    item_id: int
    item_code: str
    description: str
    uom: str
    available_qty: float
    qty_allocated: float


class AllocationUpdateItem(BaseModel):
    item_id: int
    qty_allocated: float = Field(ge=0)


class AllocationUpdate(BaseModel):
    project_id: int
    allocation_date: date
    items: List[AllocationUpdateItem]
