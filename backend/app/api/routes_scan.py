"""Scan endpoints for text, prompts, emails, code, and uploaded documents."""
from __future__ import annotations

from fastapi import APIRouter, Depends, File, Form, UploadFile
from sqlalchemy.orm import Session

from app.agents import SentinelAgent
from app.config import get_settings
from app.database import get_db
from app.detection import extract_and_sanitize_file
from app.models.schemas import ScanRequest, ScanResponse, SourceType

router = APIRouter(prefix="/api/scan", tags=["Scanner"])
agent = SentinelAgent()


@router.post("", response_model=ScanResponse)
async def scan_content(payload: ScanRequest, db: Session = Depends(get_db)) -> ScanResponse:
    return await agent.execute_scan(db=db, request=payload)


@router.post("/upload", response_model=ScanResponse)
async def scan_uploaded_file(
    file: UploadFile = File(...),
    source_type: SourceType = Form(SourceType.DOCUMENT),
    title: str = Form(""),
    use_memory: bool = Form(True),
    retain_memory: bool = Form(True),
    save_incident: bool = Form(True),
    db: Session = Depends(get_db),
) -> ScanResponse:
    settings = get_settings()
    filename, sanitized_text = await extract_and_sanitize_file(file, max_size_mb=settings.max_upload_size_mb)
    req = ScanRequest(
        content=sanitized_text,
        source_type=source_type,
        title=title.strip() or f"Uploaded File: {filename}",
        use_memory=use_memory,
        retain_memory=retain_memory,
        save_incident=save_incident,
    )
    return await agent.execute_scan(db=db, request=req)
