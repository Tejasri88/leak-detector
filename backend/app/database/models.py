"""SQLAlchemy ORM models (privacy-conscious: stores masked evidence, never raw secrets)."""
from __future__ import annotations

from datetime import datetime, timezone
import uuid

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .session import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _uuid(prefix: str) -> str:
    return f"{prefix}-{uuid.uuid4().hex[:8].upper()}"


class IncidentModel(Base):
    __tablename__ = "incidents"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=lambda: _uuid("INC"))
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    source_type: Mapped[str] = mapped_column(String(50), nullable=False)
    risk_category: Mapped[str] = mapped_column(String(120), nullable=False)
    severity: Mapped[str] = mapped_column(String(20), nullable=False)
    risk_score: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    # Only masked evidence / redacted summary is stored — never raw secrets or full docs
    masked_evidence: Mapped[str] = mapped_column(Text, nullable=False)
    content_sha256: Mapped[str] = mapped_column(String(64), nullable=False, default="")
    findings_json: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    recommendations_json: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    memories_used_json: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    status: Mapped[str] = mapped_column(String(30), nullable=False, default="open")
    is_synthetic: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    submitted_by: Mapped[str] = mapped_column(String(120), nullable=False, default="analyst@company.local")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow)

    feedback_records: Mapped[list["FeedbackModel"]] = relationship(
        back_populates="incident", cascade="all, delete-orphan", order_by="FeedbackModel.created_at.desc()"
    )


class FeedbackModel(Base):
    __tablename__ = "feedback_records"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=lambda: _uuid("FBK"))
    incident_id: Mapped[str] = mapped_column(ForeignKey("incidents.id", ondelete="CASCADE"), nullable=False)
    feedback_type: Mapped[str] = mapped_column(String(40), nullable=False)
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
    author: Mapped[str] = mapped_column(String(120), nullable=False, default="analyst@company.local")
    retained_to_hindsight: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)

    incident: Mapped["IncidentModel"] = relationship(back_populates="feedback_records")


class PolicyModel(Base):
    __tablename__ = "security_policies"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=lambda: _uuid("POL"))
    name: Mapped[str] = mapped_column(String(140), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    category: Mapped[str] = mapped_column(String(120), nullable=False)
    severity_override: Mapped[str] = mapped_column(String(20), nullable=False, default="High")
    rule_keywords_json: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    is_synthetic: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class ScanLogModel(Base):
    __tablename__ = "scan_logs"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=lambda: _uuid("SCN"))
    source_type: Mapped[str] = mapped_column(String(50), nullable=False)
    risk_score: Mapped[int] = mapped_column(Integer, nullable=False)
    severity: Mapped[str] = mapped_column(String(20), nullable=False)
    findings_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    recalled_memories_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    retained_memory: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    memory_mode: Mapped[str] = mapped_column(String(40), nullable=False, default="demo_fallback")
    is_synthetic: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class MemoryEventModel(Base):
    """Audit trail & local visibility log for Hindsight retain/recall operations.
    Note: Real persistent memory lives in Hindsight; this audit log lets the UI display
    timeline events and transparently indicate whether each event came from live Hindsight or demo mode.
    """
    __tablename__ = "memory_events"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=lambda: _uuid("MEM"))
    event_type: Mapped[str] = mapped_column(String(30), nullable=False)  # retain | recall | reflect | feedback
    memory_type: Mapped[str] = mapped_column(String(40), nullable=False, default="incident_summary")
    description: Mapped[str] = mapped_column(Text, nullable=False)
    related_incident_id: Mapped[str | None] = mapped_column(String(32), nullable=True)
    influence_description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    source: Mapped[str] = mapped_column(String(30), nullable=False, default="demo_local")  # hindsight | demo_local
    external_memory_id: Mapped[str | None] = mapped_column(String(120), nullable=True)
    is_synthetic: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class AuditTrailModel(Base):
    __tablename__ = "audit_trail"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=lambda: _uuid("AUD"))
    actor: Mapped[str] = mapped_column(String(120), nullable=False)
    action: Mapped[str] = mapped_column(String(80), nullable=False)
    target_id: Mapped[str] = mapped_column(String(64), nullable=False, default="")
    details: Mapped[str] = mapped_column(Text, nullable=False, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
