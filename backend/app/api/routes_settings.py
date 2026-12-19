"""System status, connection diagnostics, and demo reset endpoints."""
from __future__ import annotations

import os
from pathlib import Path

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import (
    AuditTrailModel,
    FeedbackModel,
    IncidentModel,
    MemoryEventModel,
    PolicyModel,
    ScanLogModel,
    get_db,
)
from app.database.seed import seed_database
from app.memory import HINDSIGHT_SETUP_INSTRUCTIONS, HindsightMemoryService

router = APIRouter(prefix="/api/settings", tags=["Settings"])
memory_service = HindsightMemoryService()

ROOT_DIR = Path(__file__).resolve().parents[3]


class HindsightSettingsUpdate(BaseModel):
    base_url: str = Field(min_length=1)
    api_key: str = Field(default="")
    bank_id: str = Field(min_length=1)


class GroqSettingsUpdate(BaseModel):
    api_key: str = Field(min_length=1)
    model: str = Field(min_length=1)


def _write_or_update_env(values: dict[str, str]) -> None:
    env_path = ROOT_DIR / ".env"
    existing: dict[str, str] = {}
    if env_path.exists():
        for raw_line in env_path.read_text(encoding="utf-8").splitlines():
            line = raw_line.strip()
            if line and not line.startswith("#") and "=" in line:
                key, value = line.split("=", 1)
                existing[key.strip()] = value.strip()

    existing.update(values)
    lines = [f"{key}={value}" for key, value in existing.items()]
    env_path.write_text("\n".join(lines) + "\n", encoding="utf-8")


@router.get("/status")
async def get_system_status() -> dict:
    settings = get_settings()
    hindsight_ok, hindsight_err = await memory_service.check_connection()
    db_engine = "PostgreSQL" if "postgres" in settings.database_url.lower() else "SQLite"

    return {
        "app_name": settings.app_name,
        "groq_connected": settings.groq_configured,
        "groq_model": settings.groq_model,
        "hindsight_connected": hindsight_ok,
        "hindsight_mode": "hindsight_live" if hindsight_ok else "demo_fallback",
        "hindsight_base_url": settings.hindsight_base_url,
        "hindsight_bank_id": settings.hindsight_bank_id,
        "hindsight_api_key_configured": bool(settings.hindsight_api_key.strip()),
        "database_engine": db_engine,
        "hindsight_error": hindsight_err,
        "setup_instructions": HINDSIGHT_SETUP_INSTRUCTIONS,
    }


@router.post("/groq")
async def configure_groq(payload: GroqSettingsUpdate) -> dict:
    api_key = payload.api_key.strip()
    model = payload.model.strip()
    os.environ["GROQ_API_KEY"] = api_key
    os.environ["GROQ_MODEL"] = model
    _write_or_update_env({
        "GROQ_API_KEY": api_key,
        "GROQ_MODEL": model,
    })

    settings = get_settings()
    settings.groq_api_key = api_key
    settings.groq_model = model
    return {
        "saved": True,
        "configured": True,
        "groq_model": model,
    }


@router.post("/hindsight")
async def configure_hindsight(payload: HindsightSettingsUpdate) -> dict:
    base_url = payload.base_url.strip().rstrip("/")
    api_key = payload.api_key.strip() or memory_service.settings.hindsight_api_key.strip()
    bank_id = payload.bank_id.strip()

    os.environ["HINDSIGHT_BASE_URL"] = base_url
    os.environ["HINDSIGHT_API_KEY"] = api_key
    os.environ["HINDSIGHT_BANK_ID"] = bank_id
    _write_or_update_env({
        "HINDSIGHT_BASE_URL": base_url,
        "HINDSIGHT_API_KEY": api_key,
        "HINDSIGHT_BANK_ID": bank_id,
    })

    memory_service.settings.hindsight_base_url = base_url
    memory_service.settings.hindsight_api_key = api_key
    memory_service.settings.hindsight_bank_id = bank_id
    memory_service._cached_connected = None
    memory_service._cached_error = None
    memory_service._cached_at = 0
    memory_service._bank_initialized = False

    ok, err = await memory_service.check_connection(force=True)
    return {
        "saved": True,
        "connected": ok,
        "detail": "Hindsight settings saved and connected." if ok else (err or "Hindsight settings saved, but connection failed."),
        "hindsight_base_url": base_url,
        "hindsight_bank_id": bank_id,
    }


@router.post("/test-hindsight")
async def test_hindsight_connection() -> dict:
    ok, err = await memory_service.check_connection(force=True)
    return {
        "connected": ok,
        "detail": "Connected to live Hindsight server successfully." if ok else (err or "Hindsight unavailable."),
    }


@router.post("/reset-demo")
def reset_demo_database(db: Session = Depends(get_db)) -> dict:
    db.query(FeedbackModel).delete()
    db.query(IncidentModel).delete()
    db.query(PolicyModel).delete()
    db.query(ScanLogModel).delete()
    db.query(MemoryEventModel).delete()
    db.query(AuditTrailModel).delete()
    db.commit()
    seed_database(db)
    return {"message": "Database reset to initial synthetic demonstration state."}
