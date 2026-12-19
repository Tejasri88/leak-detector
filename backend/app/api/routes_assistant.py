"""Sentinel AI Security Assistant endpoints."""
from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.agents import SentinelAgent
from app.database import get_db
from app.models.schemas import AssistantQueryRequest, AssistantQueryResponse

router = APIRouter(prefix="/api/assistant", tags=["Sentinel Assistant"])
agent = SentinelAgent()


@router.post("/query", response_model=AssistantQueryResponse)
async def query_sentinel(
    payload: AssistantQueryRequest, db: Session = Depends(get_db)
) -> AssistantQueryResponse:
    result = await agent.answer_assistant(
        db=db,
        question=payload.question,
        conversation_history=payload.conversation_history,
    )
    return AssistantQueryResponse(**result)
