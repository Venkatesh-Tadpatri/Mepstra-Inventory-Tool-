import enum

from sqlalchemy import Column, DateTime, Enum, Float, ForeignKey, Integer, String
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.db.base import Base


class RequisitionStatus(str, enum.Enum):
    OPEN = "OPEN"
    ORDERED = "ORDERED"
    CLOSED = "CLOSED"


class PurchaseRequisition(Base):
    __tablename__ = "purchase_requisitions"

    id = Column(Integer, primary_key=True, index=True)
    item_id = Column(Integer, ForeignKey("items.id"), nullable=False)
    required_qty = Column(Float, nullable=False)
    available_qty = Column(Float, nullable=False)
    to_purchase_qty = Column(Float, nullable=False)
    status = Column(Enum(RequisitionStatus), nullable=False, default=RequisitionStatus.OPEN)
    source_bom_header_id = Column(Integer, ForeignKey("bom_headers.id"), nullable=True)
    selected_vendor = Column(String(150), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    item = relationship("Item")
    source_bom_header = relationship("BomHeader")


class PurchaseOrderStatus(str, enum.Enum):
    DRAFT = "DRAFT"
    SENT = "SENT"
    RECEIVED = "RECEIVED"
    CLOSED = "CLOSED"


class PurchaseOrder(Base):
    __tablename__ = "purchase_orders"

    id = Column(Integer, primary_key=True, index=True)
    po_number = Column(String(50), unique=True, nullable=False)
    supplier = Column(String(200), nullable=False)
    status = Column(Enum(PurchaseOrderStatus), nullable=False, default=PurchaseOrderStatus.DRAFT)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    items = relationship("PurchaseOrderItem", back_populates="purchase_order", cascade="all, delete-orphan")
    created_by_user = relationship("User")


class PurchaseOrderItem(Base):
    __tablename__ = "purchase_order_items"

    id = Column(Integer, primary_key=True, index=True)
    po_id = Column(Integer, ForeignKey("purchase_orders.id"), nullable=False)
    item_id = Column(Integer, ForeignKey("items.id"), nullable=False)
    qty = Column(Float, nullable=False)
    rate = Column(Float, nullable=False, default=0)

    purchase_order = relationship("PurchaseOrder", back_populates="items")
    item = relationship("Item")


class Vendor(Base):
    __tablename__ = "vendors"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), unique=True, nullable=False)
    location = Column(String(200), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    materials = relationship("VendorMaterial", back_populates="vendor", cascade="all, delete-orphan")


class VendorMaterial(Base):
    __tablename__ = "vendor_materials"

    id = Column(Integer, primary_key=True, index=True)
    vendor_id = Column(Integer, ForeignKey("vendors.id"), nullable=False)
    material_name = Column(String(200), nullable=False)

    vendor = relationship("Vendor", back_populates="materials")
