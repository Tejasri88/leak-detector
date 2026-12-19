"""Incident management and feedback persistence service."""
from __future__ import annotations

import json
from typing import List, Optional

from sqlalchemy.orm import Session

from app.database.models import AuditTrailModel, FeedbackModel, IncidentModel
from app.models.schemas import (
    FeedbackRecordSchema,
    FeedbackType,
    FindingSchema,
    IncidentSchema,
    IncidentStatus,
    RecalledMemoryItem,
    Severity,
)


def incident_to_schema(row: IncidentModel) -> IncidentSchema:
    findings_raw = json.loads(row.findings_json or "[]")
    recommendations = json.loads(row.recommendations_json or "[]")
    memories_raw = json.loads(row.memories_used_json or "[]")

    return IncidentSchema(
        id=row.id,
        title=row.title,
        source_type=row.source_type,
        risk_category=row.risk_category,
        severity=Severity(row.severity),
        risk_score=row.risk_score,
        description=row.description,
        masked_evidence=row.masked_evidence,
        findings=[FindingSchema(**f) for f in findings_raw],
        ai_recommendations=recommendations,
        status=IncidentStatus(row.status),
        is_synthetic=row.is_synthetic,
        submitted_by=row.submitted_by,
        hindsight_memories_used=[RecalledMemoryItem(**m) for m in memories_raw],
        feedback_history=[
            FeedbackRecordSchema(
                id=fb.id,
                incident_id=fb.incident_id,
                feedback_type=fb.feedback_type,
                notes=fb.notes,
                author=fb.author,
                retained_to_hindsight=fb.retained_to_hindsight,
                created_at=fb.created_at,
            )
            for fb in row.feedback_records
        ],
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


def list_incidents(
    db: Session,
    severity: Optional[str] = None,
    status: Optional[str] = None,
    category: Optional[str] = None,
    include_synthetic: bool = True,
) -> List[IncidentSchema]:
    query = db.query(IncidentModel)
    if severity and severity != "all":
        query = query.filter(IncidentModel.severity == severity)
    if status and status != "all":
        query = query.filter(IncidentModel.status == status)
    if category and category != "all":
        query = query.filter(IncidentModel.risk_category == category)
    if not include_synthetic:
        query = query.filter(IncidentModel.is_synthetic.is_(False))
    rows = query.order_by(IncidentModel.created_at.desc()).all()
    return [incident_to_schema(r) for r in rows]


def get_incident(db: Session, incident_id: str) -> Optional[IncidentSchema]:
    row = db.query(IncidentModel).filter(IncidentModel.id == incident_id).first()
    return incident_to_schema(row) if row else None


def find_similar_incidents(
    db: Session, risk_category: str, exclude_id: Optional[str] = None, limit: int = 5
) -> List[IncidentSchema]:
    query = db.query(IncidentModel).filter(IncidentModel.risk_category == risk_category)
    if exclude_id:
        query = query.filter(IncidentModel.id != exclude_id)
    rows = query.order_by(IncidentModel.created_at.desc()).limit(limit).all()
    return [incident_to_schema(r) for r in rows]


def map_feedback_to_status(feedback_type: FeedbackType, current_status: str) -> str:
    if feedback_type == FeedbackType.RESOLVED:
        return IncidentStatus.RESOLVED.value
    if feedback_type == FeedbackType.ESCALATED:
        return IncidentStatus.ESCALATED.value
    if feedback_type == FeedbackType.FALSE_POSITIVE:
        return IncidentStatus.FALSE_POSITIVE.value
    if feedback_type == FeedbackType.TRUE_POSITIVE and current_status == IncidentStatus.FALSE_POSITIVE.value:
        return IncidentStatus.OPEN.value
    return current_status


def record_feedback(
    db: Session,
    incident_id: str,
    feedback_type: FeedbackType,
    notes: str,
    author: str,
    retained_to_hindsight: bool,
) -> Optional[IncidentSchema]:
    row = db.query(IncidentModel).filter(IncidentModel.id == incident_id).first()
    if not row:
        return None

    row.status = map_feedback_to_status(feedback_type, row.status)
    fb = FeedbackModel(
        incident_id=incident_id,
        feedback_type=feedback_type.value,
        notes=notes.strip(),
        author=author.strip() or "security-analyst@company.local",
        retained_to_hindsight=retained_to_hindsight,
    )
    db.add(fb)
    db.add(
        AuditTrailModel(
            actor=fb.author,
            action=f"feedback_{feedback_type.value}",
            target_id=incident_id,
            details=f"Marked incident as {feedback_type.value}. Retained to Hindsight: {retained_to_hindsight}.",
        )
    )
    db.commit()
    db.refresh(row)
    return incident_to_schema(row)
