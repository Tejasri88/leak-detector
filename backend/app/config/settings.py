"""Application settings loaded from environment variables."""
from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT_DIR = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(str(ROOT_DIR / ".env"), ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "Invisible Knowledge Leak Detector"
    app_env: str = "development"
    database_url: str = f"sqlite:///{(ROOT_DIR / 'backend' / 'knowledge_leaks.db').as_posix()}"

    # Groq LLM settings
    groq_api_key: str = ""
    groq_model: str = "openai/gpt-oss-120b"

    # Hindsight by Vectorize settings
    hindsight_api_key: str = ""
    hindsight_base_url: str = "http://localhost:8888"
    hindsight_bank_id: str = "sentinel-org-security"

    # Security & Upload limits
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    max_upload_size_mb: int = 10

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def groq_configured(self) -> bool:
        return bool(self.groq_api_key and self.groq_api_key.strip())

    @property
    def hindsight_configured(self) -> bool:
        # Hindsight Cloud requires api_key + base_url; local Hindsight can run on base_url without api_key
        has_url = bool(self.hindsight_base_url and self.hindsight_base_url.strip())
        if "vectorize.io" in self.hindsight_base_url:
            return has_url and bool(self.hindsight_api_key and self.hindsight_api_key.strip())
        return has_url and bool(self.hindsight_api_key and self.hindsight_api_key.strip())


@lru_cache
def get_settings() -> Settings:
    return Settings()
