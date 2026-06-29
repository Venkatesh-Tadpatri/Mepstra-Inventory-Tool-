from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, get_db, require_role
from app.models.project import Project, ProjectAllocation
from app.models.user import User, UserRole
from app.schemas.project import (
    AllocationCreate,
    AllocationOut,
    AllocationUpdate,
    ProjectAllocationSummaryItem,
    ProjectCreate,
    ProjectOut,
)
from app.services.allocation_service import (
    create_allocation,
    get_project_allocation_summary,
    update_project_allocation,
)

router = APIRouter(prefix="/api/projects", tags=["Projects & Allocation"])

ALLOCATE_ROLES = (UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.STORE_MANAGER)


def _serialize_allocation(allocation: ProjectAllocation) -> dict:
    return {
        "id": allocation.id,
        "project_id": allocation.project_id,
        "project_name": allocation.project.name,
        "allocation_date": allocation.allocation_date,
        "created_at": allocation.created_at,
        "items": [
            {
                "item_id": ai.item_id,
                "item_code": ai.item.item_code,
                "description": ai.item.description,
                "qty_allocated": ai.qty_allocated,
            }
            for ai in allocation.items
        ],
    }


@router.get("", response_model=List[ProjectOut])
def list_projects(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return db.query(Project).order_by(Project.name).all()


@router.post("", response_model=ProjectOut, status_code=201)
def create_project(
    payload: ProjectCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_role(*ALLOCATE_ROLES)),
):
    if db.query(Project).filter(Project.name == payload.name).first():
        raise HTTPException(status_code=400, detail="Project already exists")
    project = Project(name=payload.name)
    db.add(project)
    db.commit()
    db.refresh(project)
    return project


@router.get("/allocations", response_model=List[AllocationOut])
def list_allocations(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    allocations = (
        db.query(ProjectAllocation).order_by(ProjectAllocation.created_at.desc()).all()
    )
    return [_serialize_allocation(a) for a in allocations]


@router.post("/allocations", response_model=AllocationOut, status_code=201)
def allocate_stock(
    payload: AllocationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(*ALLOCATE_ROLES)),
):
    allocation = create_allocation(db, payload, current_user)
    return _serialize_allocation(allocation)


@router.get("/{project_id}/summary", response_model=List[ProjectAllocationSummaryItem])
def get_project_summary(
    project_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    return get_project_allocation_summary(db, project_id)


@router.put("/{project_id}/allocations", response_model=Optional[AllocationOut])
def update_allocation(
    project_id: int,
    payload: AllocationUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(*ALLOCATE_ROLES)),
):
    if payload.project_id != project_id:
        raise HTTPException(status_code=400, detail="Project id mismatch")
    allocation = update_project_allocation(db, payload, current_user)
    if allocation is None:
        return None
    return _serialize_allocation(allocation)
