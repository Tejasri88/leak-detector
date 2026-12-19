"""FastAPI entrypoint for Invisible Knowledge Leak Detector (Sentinel)."""
from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import (
    routes_analytics,
    routes_assistant,
    routes_demo,
    routes_incidents,
    routes_memory,
    routes_policies,
    routes_scan,
    routes_settings,
)
from app.config import get_settings
from app.database import Base, SessionLocal, engine
from app.database.seed import seed_database


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description="AI Security Agent that detects, remembers, and prevents organizational knowledge leakage using Hindsight by Vectorize and Groq.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(routes_scan.router)
app.include_router(routes_incidents.router)
app.include_router(routes_memory.router)
app.include_router(routes_assistant.router)
app.include_router(routes_policies.router)
app.include_router(routes_analytics.router)
app.include_router(routes_demo.router)
app.include_router(routes_settings.router)


@app.get("/api/health")
def health_check() -> dict:
    return {"status": "ok", "service": settings.app_name}
