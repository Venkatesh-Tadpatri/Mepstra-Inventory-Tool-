from sqlalchemy import Column, DateTime, Float, ForeignKey, Integer, String
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.db.base import Base


class BomHeader(Base):
    __tablename__ = "bom_headers"

    id = Column(Integer, primary_key=True, index=True)
    project_name = Column(String(200), nullable=False)
    file_name = Column(String(255), nullable=True)
    uploaded_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    uploaded_at = Column(DateTime(timezone=True), server_default=func.now())

    items = relationship("BomItem", back_populates="bom_header", cascade="all, delete-orphan")
    uploaded_by_user = relationship("User")


class BomItem(Base):
    __tablename__ = "bom_items"

    id = Column(Integer, primary_key=True, index=True)
    bom_header_id = Column(Integer, ForeignKey("bom_headers.id"), nullable=False)
    item_code = Column(String(80), nullable=False)
    description = Column(String(1000), nullable=True)
    required_qty = Column(Float, nullable=False)
    category = Column(String(200), nullable=True)

    bom_header = relationship("BomHeader", back_populates="items")
