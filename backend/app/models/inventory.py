import enum

from sqlalchemy import (
    Column,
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
    brand = Column(String(80), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    stock_entries = relationship("ItemStock", back_populates="item", cascade="all, delete-orphan")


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
    invoice_no = Column(String(100), nullable=True)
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
    supplier = Column(String(150), nullable=True)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    item = relationship("Item")
    location = relationship("Location")
    created_by_user = relationship("User")
