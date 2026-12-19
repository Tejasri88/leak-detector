"""Hindsight Memory Intelligence endpoints."""
from __future__ import annotations

from collections import Counter
from typing import Any, Dict

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import IncidentModel, MemoryEventModel, get_db
from app.memory import HINDSIGHT_SETUP_INSTRUCTIONS, HindsightMemoryService
from app.models.schemas import MemoryOverviewResponse, MemoryTimelineItem

router = APIRouter(prefix="/api/memory", tags=["Memory Intelligence"])
memory_service = HindsightMemoryService()


class RecallTestRequest(BaseModel):
    query: str


@router.get("/overview", response_model=MemoryOverviewResponse)
async def get_memory_overview(db: Session = Depends(get_db)) -> MemoryOverviewResponse:
    settings = get_settings()
    connected, _ = await memory_service.check_connection()

    events = db.query(MemoryEventModel).order_by(MemoryEventModel.created_at.desc()).all()
    incidents = db.query(IncidentModel).all()

    retained = [e for e in events if e.event_type in ("retain", "feedback")]
    recalls = [e for e in events if e.event_type == "recall"]
    feedback_events = [e for e in events if e.event_type == "feedback" or "false_positive" in e.memory_type or "remediation" in e.memory_type]

    cat_counter = Counter(i.risk_category for i in incidents)
    frequently_detected = [{"category": c, "count": n} for c, n in cat_counter.most_common(6)]

    historical_patterns = []
    for cat, cnt in cat_counter.most_common(5):
        cat_rows = [i for i in incidents if i.risk_category == cat]
        historical_patterns.append(
            {
                "category": cat,
                "count": cnt,
                "resolved": sum(1 for r in cat_rows if r.status == "resolved"),
                "false_positives": sum(1 for r in cat_rows if r.status == "false_positive"),
            }
        )

    learned_preferences = []
    for ev in feedback_events[:5]:
        learned_preferences.append(ev.influence_description or ev.description[:120])
    if not learned_preferences:
        learned_preferences = [
            "Prioritize credential rotation and CloudTrail/audit log review for API token exposures.",
            "Distinguish explicit placeholder tokens from live secrets using analyst false-positive history.",
        ]

    timeline = [
        MemoryTimelineItem(
            id=ev.id,
            description=ev.description,
            memory_type=ev.memory_type,
            retained_at=ev.created_at,
            related_incident_id=ev.related_incident_id,
            influence_description=ev.influence_description,
            source=ev.source,
            is_synthetic=ev.is_synthetic,
        )
        for ev in events[:30]
    ]

    return MemoryOverviewResponse(
        hindsight_connected=connected,
        mode="hindsight_live" if connected else "demo_fallback",
        bank_id=settings.hindsight_bank_id,
        total_memories_retained=len(retained),
        total_memory_recalls=len(recalls),
        feedback_improvements_count=len(feedback_events),
        learned_preferences=learned_preferences,
        historical_patterns=historical_patterns,
        frequently_detected_categories=frequently_detected,
        timeline=timeline,
        setup_instructions=HINDSIGHT_SETUP_INSTRUCTIONS,
    )


@router.post("/recall")
async def test_memory_recall(payload: RecallTestRequest, db: Session = Depends(get_db)) -> Dict[str, Any]:
    recalled, connected, err = await memory_service.recall_memories(db=db, query=payload.query, limit=6)
    reflection, _, _ = await memory_service.reflect_memories(query=payload.query)
    return {
        "mode": "hindsight_live" if connected else "demo_fallback",
        "hindsight_connected": connected,
        "results": [r.model_dump() for r in recalled],
        "reflection": reflection,
        "notice": err,
    }
