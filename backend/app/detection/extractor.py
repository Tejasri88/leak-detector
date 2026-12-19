"""Safe file extraction and sanitization for TXT, PDF, and DOCX uploads."""
from __future__ import annotations

import io
import os
import re
from pathlib import Path
from typing import Tuple

from fastapi import HTTPException, UploadFile
from pypdf import PdfReader
from docx import Document

ALLOWED_EXTENSIONS = {".txt", ".md", ".log", ".csv", ".json", ".py", ".ts", ".js", ".env", ".pdf", ".docx"}
MAX_EXTRACTED_CHARS = 150_000


def sanitize_extracted_text(raw: str) -> str:
    """Strip null bytes and non-printable control characters while preserving newlines/tabs."""
    cleaned = raw.replace("\x00", "")
    cleaned = re.sub(r"[\x01-\x08\x0b\x0c\x0e-\x1f\x7f]", "", cleaned)
    if len(cleaned) > MAX_EXTRACTED_CHARS:
        cleaned = cleaned[:MAX_EXTRACTED_CHARS]
    return cleaned.strip()


async def extract_and_sanitize_file(file: UploadFile, max_size_mb: int = 10) -> Tuple[str, str]:
    """Validate file extension and size, then extract sanitized plain text."""
    filename = os.path.basename(file.filename or "uploaded_file.txt")
    ext = Path(filename).suffix.lower()

    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{ext}'. Supported types: TXT, PDF, DOCX, and common text/code files.",
        )

    raw_bytes = await file.read()
    max_bytes = max_size_mb * 1024 * 1024
    if len(raw_bytes) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(raw_bytes) > max_bytes:
        raise HTTPException(
            status_code=413,
            detail=f"File exceeds maximum allowed size of {max_size_mb} MB.",
        )

    try:
        if ext == ".pdf":
            reader = PdfReader(io.BytesIO(raw_bytes))
            pages = [page.extract_text() or "" for page in reader.pages[:50]]
            text = "\n".join(pages)
        elif ext == ".docx":
            doc = Document(io.BytesIO(raw_bytes))
            paragraphs = [p.text for p in doc.paragraphs]
            for table in doc.tables:
                for row in table.rows:
                    paragraphs.append(" | ".join(cell.text.strip() for cell in row.cells))
            text = "\n".join(paragraphs)
        else:
            text = raw_bytes.decode("utf-8", errors="replace")
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Failed to parse uploaded file safely: {exc}") from exc

    sanitized = sanitize_extracted_text(text)
    if not sanitized:
        raise HTTPException(status_code=400, detail="No readable text content found in the uploaded file.")

    return filename, sanitized
