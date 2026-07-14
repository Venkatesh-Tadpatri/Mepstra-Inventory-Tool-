import enum

from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    Enum,
    Float,
    ForeignKey,
    Integer,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.db.base import Base


class Location(Base):
    __tablename__ = "locations"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), unique=True, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class Item(Base):
    __tablename__ = "items"

    id = Column(Integer, primary_key=True, index=True)
    item_code = Column(String(80), unique=True, index=True, nullable=False)
    description = Column(String(1000), nullable=False)
    uom = Column(String(30), nullable=False, default="Nos")
    rate = Column(Float, nullable=False, default=0)
    reorder_level = Column(Float, nullable=False, default=0)
    barcode = Column(String(120), nullable=True, index=True)
    qr_code = Column(String(120), nullable=True, index=True)
    brand = Column(String(80), nullable=True)
    commodity = Column(String(80), nullable=True, index=True)
    item_type = Column(String(40), nullable=False, default="STANDARD")
    is_fabricated = Column(Boolean, nullable=False, default=False)
    parent_item_id = Column(Integer, ForeignKey("items.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    stock_entries = relationship("ItemStock", back_populates="item", cascade="all, delete-orphan")
    parent_item = relationship("Item", remote_side=[id])


class FabricationComponent(Base):
    __tablename__ = "fabrication_components"
    __table_args__ = (UniqueConstraint("fabricated_item_id", "component_item_id", name="uq_fab_component"),)

    id = Column(Integer, primary_key=True, index=True)
    fabricated_item_id = Column(Integer, ForeignKey("items.id"), nullable=False)
    component_item_id = Column(Integer, ForeignKey("items.id"), nullable=False)
    qty_required = Column(Float, nullable=False, default=1)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    fabricated_item = relationship("Item", foreign_keys=[fabricated_item_id])
    component_item = relationship("Item", foreign_keys=[component_item_id])


class ItemStock(Base):
    __tablename__ = "item_stock"
    __table_args__ = (UniqueConstraint("item_id", "location_id", name="uq_item_location"),)

    id = Column(Integer, primary_key=True, index=True)
    item_id = Column(Integer, ForeignKey("items.id"), nullable=False)
    location_id = Column(Integer, ForeignKey("locations.id"), nullable=False)
    quantity = Column(Float, nullable=False, default=0)

    item = relationship("Item", back_populates="stock_entries")
    location = relationship("Location")


class TransactionType(str, enum.Enum):
    IN = "IN"
    OUT = "OUT"
    ADJUST = "ADJUST"


class UploadDocument(Base):
    __tablename__ = "upload_documents"

    id = Column(Integer, primary_key=True, index=True)
    doc_type = Column(String(20), nullable=False)  # "INVOICE" or "EXCEL"
    file_name = Column(String(255), nullable=False)
    stored_path = Column(String(500), nullable=False)
    vendor = Column(String(255), nullable=True)
    vendor_location = Column(String(255), nullable=True)
    invoice_no = Column(String(100), nullable=True)
    invoice_date = Column(Date, nullable=True)
    po_number = Column(String(100), nullable=True)
    payment_status = Column(String(40), nullable=False, default="PENDING")
    credit_period_days = Column(Integer, nullable=False, default=0)
    payment_due_date = Column(Date, nullable=True)
    paid_amount = Column(Float, nullable=False, default=0)
    outstanding_amount = Column(Float, nullable=False, default=0)
    items_count = Column(Integer, nullable=False, default=0)
    created_count = Column(Integer, nullable=False, default=0)
    updated_count = Column(Integer, nullable=False, default=0)
    uploaded_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    uploaded_at = Column(DateTime(timezone=True), server_default=func.now())

    uploaded_by_user = relationship("User")


class StockTransaction(Base):
    __tablename__ = "stock_transactions"

    id = Column(Integer, primary_key=True, index=True)
    item_id = Column(Integer, ForeignKey("items.id"), nullable=False)
    location_id = Column(Integer, ForeignKey("locations.id"), nullable=False)
    type = Column(Enum(TransactionType), nullable=False)
    qty = Column(Float, nullable=False)
    reference = Column(String(150), nullable=True)
    batch = Column(String(80), nullable=True)
    manufacturing_date = Column(Date, nullable=True)
    expiry_date = Column(Date, nullable=True)
    purchase_date = Column(Date, nullable=True)
    invoice_no = Column(String(100), nullable=True, index=True)
    invoice_date = Column(Date, nullable=True)
    po_number = Column(String(100), nullable=True)
    po_id = Column(Integer, ForeignKey("purchase_orders.id"), nullable=True)
    payment_status = Column(String(40), nullable=False, default="PENDING")
    supplier = Column(String(150), nullable=True)
    unit_rate = Column(Float, nullable=False, default=0)
    authorized_person = Column(String(150), nullable=True)
    requested_by = Column(String(150), nullable=True)
    approved_by = Column(String(150), nullable=True)
    issued_by = Column(String(150), nullable=True)
    received_by = Column(String(150), nullable=True)
    approval_status = Column(String(40), nullable=False, default="RECORDED")
    created_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    item = relationship("Item")
    location = relationship("Location")
    created_by_user = relationship("User")
