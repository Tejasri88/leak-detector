"""Security policy management endpoints."""
from __future__ import annotations

from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.schemas import PolicyCreate, PolicySchema, PolicyUpdate
from app.services.policy_service import create_policy, delete_policy, list_policies, update_policy

router = APIRouter(prefix="/api/policies", tags=["Security Policies"])


@router.get("", response_model=List[PolicySchema])
def get_policies(db: Session = Depends(get_db)) -> List[PolicySchema]:
    return list_policies(db)


@router.post("", response_model=PolicySchema)
def add_policy(payload: PolicyCreate, db: Session = Depends(get_db)) -> PolicySchema:
    return create_policy(db, payload)


@router.patch("/{policy_id}", response_model=PolicySchema)
def edit_policy(policy_id: str, payload: PolicyUpdate, db: Session = Depends(get_db)) -> PolicySchema:
    updated = update_policy(db, policy_id, payload)
    if not updated:
        raise HTTPException(status_code=404, detail="Policy not found")
    return updated


@router.delete("/{policy_id}")
def remove_policy(policy_id: str, db: Session = Depends(get_db)) -> dict:
    if not delete_policy(db, policy_id):
        raise HTTPException(status_code=404, detail="Policy not found")
    return {"deleted": True}
