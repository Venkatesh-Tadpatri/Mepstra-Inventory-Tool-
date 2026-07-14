import io
from datetime import datetime, timedelta
from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import StreamingResponse
from sqlalchemy import extract
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, get_db, require_role
from app.models.bom import BomHeader, BomItem
from app.models.project import Project
from app.models.purchase import PurchaseRequisition
from app.models.user import User, UserRole
from app.schemas.bom import BomCheckResult, BomHeaderOut, BomReportRow
from app.services.bom_check_service import run_bom_check
from app.services.file_import_service import generate_bom_template, parse_bom_file

router = APIRouter(prefix="/api/bom", tags=["BOM"])

UPLOAD_ROLES = (UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.PRODUCTION, UserRole.STORE_MANAGER)


@router.get("/template")
def download_bom_template(_: User = Depends(get_current_user)):
    content = generate_bom_template()
    return StreamingResponse(
        io.BytesIO(content),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="bom_upload_template.xlsx"'},
    )


@router.get("", response_model=List[BomHeaderOut])
def list_boms(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return db.query(BomHeader).order_by(BomHeader.uploaded_at.desc()).all()


@router.get("/reports/list", response_model=List[BomReportRow])
def list_bom_reports(
    month: Optional[int] = Query(default=None, ge=1, le=12),
    year: Optional[int] = Query(default=None, ge=2000),
    project_name: Optional[str] = Query(default=None),
    start_date: Optional[str] = Query(default=None),
    end_date: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    query = db.query(BomHeader)
    if project_name:
        query = query.filter(BomHeader.project_name.ilike(f"%{project_name}%"))
    if start_date or end_date:
        if start_date:
            query = query.filter(BomHeader.uploaded_at >= datetime.fromisoformat(start_date))
        if end_date:
            query = query.filter(BomHeader.uploaded_at < datetime.fromisoformat(end_date) + timedelta(days=1))
    else:
        if year:
            query = query.filter(extract("year", BomHeader.uploaded_at) == year)
        if month:
            query = query.filter(extract("month", BomHeader.uploaded_at) == month)

    headers = query.order_by(BomHeader.uploaded_at.desc()).all()

    rows = []
    for header in headers:
        result = run_bom_check(db, header, create_requisitions=False)
        total = result.summary.total_items
        in_stock_percentage = round((result.summary.available_items / total) * 100, 1) if total else 0.0
        rows.append(
            BomReportRow(
                bom_header_id=header.id,
                project_name=header.project_name,
                file_name=header.file_name,
                uploaded_at=header.uploaded_at,
                total_items=total,
                available_items=result.summary.available_items,
                shortage_items=result.summary.shortage_items,
                out_of_stock_items=result.summary.out_of_stock_items,
                in_stock_percentage=in_stock_percentage,
                total_stock_value=result.summary.total_stock_value,
                total_purchase_value=result.summary.total_purchase_value,
            )
        )
    return rows


@router.get("/latest-for-project", response_model=BomCheckResult)
def latest_bom_for_project(
    project_name: str,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    bom_header = (
        db.query(BomHeader)
        .filter(BomHeader.project_name == project_name)
        .order_by(BomHeader.uploaded_at.desc())
        .first()
    )
    if not bom_header:
        raise HTTPException(status_code=404, detail="No BOM uploaded for this project")
    return run_bom_check(db, bom_header, create_requisitions=False)


@router.get("/{bom_id}", response_model=BomHeaderOut)
def get_bom(bom_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    bom = db.query(BomHeader).filter(BomHeader.id == bom_id).first()
    if not bom:
        raise HTTPException(status_code=404, detail="BOM not found")
    return bom


@router.post("/upload", response_model=BomHeaderOut, status_code=201)
async def upload_bom(
    project_name: str = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(*UPLOAD_ROLES)),
):
    rows = await parse_bom_file(file)

    project_name = project_name.strip()
    if project_name and not db.query(Project).filter(Project.name == project_name).first():
        db.add(Project(name=project_name))

    bom_header = BomHeader(
        project_name=project_name, file_name=file.filename, uploaded_by=current_user.id
    )
    db.add(bom_header)
    db.flush()

    for row in rows:
        db.add(
            BomItem(
                bom_header_id=bom_header.id,
                item_code=row["item_code"],
                description=row["description"],
                required_qty=row["required_qty"],
                category=row.get("category"),
            )
        )

    try:
        db.commit()
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(status_code=400, detail=f"Could not save this BOM: {exc}")

    db.refresh(bom_header)
    return bom_header


@router.delete("/{bom_id}", status_code=204)
def delete_bom(
    bom_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_role(*UPLOAD_ROLES)),
):
    bom = db.query(BomHeader).filter(BomHeader.id == bom_id).first()
    if not bom:
        raise HTTPException(status_code=404, detail="BOM not found")
    db.query(PurchaseRequisition).filter(PurchaseRequisition.source_bom_header_id == bom_id).update(
        {"source_bom_header_id": None}
    )
    db.delete(bom)
    db.commit()
    return None


@router.post("/{bom_id}/check", response_model=BomCheckResult)
def check_bom(bom_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    bom_header = db.query(BomHeader).filter(BomHeader.id == bom_id).first()
    if not bom_header:
        raise HTTPException(status_code=404, detail="BOM not found")
    return run_bom_check(db, bom_header)
