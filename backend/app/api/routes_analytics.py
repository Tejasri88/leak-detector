"""Dashboard analytics & audit trail endpoints."""
from __future__ import annotations

from typing import Any, Dict, List

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import AuditTrailModel, get_db
from app.services.analytics_service import get_dashboard_analytics

router = APIRouter(prefix="/api/analytics", tags=["Analytics"])


@router.get("/dashboard")
def dashboard_analytics(db: Session = Depends(get_db)) -> Dict[str, Any]:
    return get_dashboard_analytics(db)


@router.get("/audit-trail")
def audit_trail(db: Session = Depends(get_db)) -> List[Dict[str, Any]]:
    rows = db.query(AuditTrailModel).order_by(AuditTrailModel.created_at.desc()).limit(50).all()
    return [
        {
            "id": r.id,
            "actor": r.actor,
            "action": r.action,
            "target_id": r.target_id,
            "details": r.details,
            "created_at": r.created_at,
        }
        for r in rows
    ]
