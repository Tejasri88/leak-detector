"""Live Hackathon Demo comparison endpoint (Memory-Enabled vs Memory-Disabled)."""
from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.agents import SentinelAgent
from app.database import get_db
from app.models.schemas import (
    LiveDemoCompareRequest,
    LiveDemoCompareResponse,
    ScanRequest,
)

router = APIRouter(prefix="/api/demo", tags=["Live Demo"])
agent = SentinelAgent()


@router.post("/compare", response_model=LiveDemoCompareResponse)
async def compare_with_and_without_memory(
    payload: LiveDemoCompareRequest, db: Session = Depends(get_db)
) -> LiveDemoCompareResponse:
    """Run the exact same content through:
    1) Memory-enabled pipeline (recalls Hindsight/demo memories, saves incident & retains summary)
    2) Memory-disabled baseline (no recall, no retain, no duplicate incident save)
    """
    without_req = ScanRequest(
        content=payload.content,
        source_type=payload.source_type,
        title=payload.title or "Stateless Baseline Scan",
        use_memory=False,
        retain_memory=False,
        save_incident=False,
    )
    without_res = await agent.execute_scan(db=db, request=without_req)

    with_req = ScanRequest(
        content=payload.content,
        source_type=payload.source_type,
        title=payload.title or "Memory-Aware Sentinel Scan",
        use_memory=True,
        retain_memory=True,
        save_incident=True,
    )
    with_res = await agent.execute_scan(db=db, request=with_req)

    recalled_cnt = with_res.memory_activity.recalled_count
    is_illustrative = not with_res.memory_activity.hindsight_connected

    if recalled_cnt > 0:
        comparison_summary = (
            f"Stateless AI produced generic remediation ({without_res.overall_severity.value}, score {without_res.overall_risk_score}). "
            f"Sentinel recalled {recalled_cnt} prior organizational memory item(s) and enriched the assessment with "
            f"company-validated resolution context ({with_res.memory_activity.memory_influence_summary})."
        )
    else:
        comparison_summary = (
            "No prior matching memories were found yet for this pattern. Both runs produced baseline detection, "
            "and Sentinel has now retained this incident summary so subsequent similar scans will recall it."
        )

    return LiveDemoCompareResponse(
        with_memory=with_res,
        without_memory=without_res,
        comparison_summary=comparison_summary,
        is_illustrative_memory=is_illustrative,
    )
