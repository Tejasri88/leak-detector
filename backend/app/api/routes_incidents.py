"""Incident management and feedback learning endpoints."""
from __future__ import annotations

from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.agents import SentinelAgent
from app.database import get_db
from app.models.schemas import FeedbackRequest, IncidentSchema
from app.services.incident_service import find_similar_incidents, get_incident, list_incidents

router = APIRouter(prefix="/api/incidents", tags=["Incidents"])
agent = SentinelAgent()


@router.get("", response_model=List[IncidentSchema])
def get_incidents(
    severity: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    include_synthetic: bool = Query(True),
    db: Session = Depends(get_db),
) -> List[IncidentSchema]:
    return list_incidents(
        db=db,
        severity=severity,
        status=status,
        category=category,
        include_synthetic=include_synthetic,
    )


@router.get("/{incident_id}", response_model=IncidentSchema)
def get_incident_detail(incident_id: str, db: Session = Depends(get_db)) -> IncidentSchema:
    inc = get_incident(db, incident_id)
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found")
    return inc


@router.get("/{incident_id}/similar", response_model=List[IncidentSchema])
def get_similar_incidents(incident_id: str, db: Session = Depends(get_db)) -> List[IncidentSchema]:
    inc = get_incident(db, incident_id)
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found")
    return find_similar_incidents(db, risk_category=inc.risk_category, exclude_id=incident_id, limit=4)


@router.post("/{incident_id}/feedback", response_model=IncidentSchema)
async def submit_incident_feedback(
    incident_id: str, payload: FeedbackRequest, db: Session = Depends(get_db)
) -> IncidentSchema:
    updated = await agent.process_feedback(
        db=db,
        incident_id=incident_id,
        feedback_type=payload.feedback_type,
        notes=payload.notes,
        author=payload.author,
    )
    if not updated:
        raise HTTPException(status_code=404, detail="Incident not found")
    return updated
