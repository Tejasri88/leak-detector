"""Official Hindsight by Vectorize memory service with transparent demo-mode fallback."""
from __future__ import annotations

import asyncio
import logging
import re
import time
from typing import Any, Dict, List, Optional, Tuple

from hindsight_client import Hindsight
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database.models import MemoryEventModel
from app.models.schemas import RecalledMemoryItem

logger = logging.getLogger(__name__)

HINDSIGHT_SETUP_INSTRUCTIONS = (
    "To enable live persistent Hindsight memory:\n"
    "1. Hindsight Cloud: Set HINDSIGHT_BASE_URL=https://api.hindsight.vectorize.io and "
    "HINDSIGHT_API_KEY=<your-key> in .env.\n"
    "2. Local Hindsight Docker: Run `docker run -it --pull always --name hindsight -p 8888:8888 -p 9999:9999 "
    "-e HINDSIGHT_API_LLM_API_KEY=$GROQ_API_KEY -v hindsight-data:/home/hindsight/.pg0 "
    "ghcr.io/vectorize-io/hindsight:latest` and set HINDSIGHT_BASE_URL=http://localhost:8888 in .env."
)


class HindsightMemoryService:
    """Integrates official hindsight-client (`aretain`, `arecall`, `areflect`, `acreate_bank`)."""

    def __init__(self) -> None:
        self.settings = get_settings()
        self._last_error: Optional[str] = None
        self._bank_initialized: bool = False
        self._cached_connected: Optional[bool] = None
        self._cached_error: Optional[str] = None
        self._cached_at: float = 0.0

    def _has_usable_config(self) -> bool:
        url = (self.settings.hindsight_base_url or "").strip()
        if not url:
            return False
        if "vectorize.io" in url and not (self.settings.hindsight_api_key or "").strip():
            return False
        return True

    def _build_client(self, timeout: float = 15.0, max_attempts: int = 2) -> Hindsight:
        api_key = (self.settings.hindsight_api_key or "").strip() or None
        client = Hindsight(
            base_url=self.settings.hindsight_base_url.strip(),
            api_key=api_key,
            timeout=timeout,
            max_attempts=max_attempts,
        )
        # Avoid multi-second exponential retries on health/version checks
        if max_attempts == 1 and getattr(client, "_api_client", None):
            client._api_client.configuration.retries = 0
        return client

    async def check_connection(self, force: bool = False) -> Tuple[bool, Optional[str]]:
        """Actively verify connectivity to the configured Hindsight server/cloud."""
        if not self._has_usable_config():
            msg = "Hindsight API key or base URL is not configured; running in clearly labelled Demo Fallback mode."
            self._last_error = msg
            return False, msg

        now = time.monotonic()
        if not force and self._cached_connected is not None and (now - self._cached_at) < 15.0:
            return self._cached_connected, self._cached_error

        client = self._build_client(timeout=1.5, max_attempts=1)
        try:
            await asyncio.wait_for(client.aget_version(), timeout=1.5)
            self._last_error = None
            self._cached_connected = True
            self._cached_error = None
            self._cached_at = now
            return True, None
        except Exception as exc:
            msg = f"Unable to reach Hindsight at {self.settings.hindsight_base_url}: {type(exc).__name__}: {exc}"
            self._last_error = msg
            self._cached_connected = False
            self._cached_error = msg
            self._cached_at = now
            logger.info("Hindsight unreachable, using demo fallback: %s", exc)
            return False, msg
        finally:
            try:
                await asyncio.wait_for(client.aclose(), timeout=1.0)
            except Exception:
                pass

    async def _ensure_bank(self, client: Hindsight) -> None:
        if self._bank_initialized:
            return
        try:
            await client.acreate_bank(
                bank_id=self.settings.hindsight_bank_id,
                name="Sentinel Organizational Security Memory",
                mission=(
                    "Retain privacy-safe summaries of knowledge leak incidents, analyst triage feedback "
                    "(true positives, false positives, resolutions), company policies, and remediation outcomes "
                    "to improve future leak detection and security guidance."
                ),
            )
            self._bank_initialized = True
        except Exception as exc:
            # Bank may already exist or server handles implicit creation on retain
            logger.debug("acreate_bank note: %s", exc)
            self._bank_initialized = True

    async def recall_memories(
        self,
        db: Session,
        query: str,
        limit: int = 5,
    ) -> Tuple[List[RecalledMemoryItem], bool, Optional[str]]:
        """STEP 2: RECALL relevant historical memories from Hindsight (or demo fallback)."""
        recalled: List[RecalledMemoryItem] = []
        connected, err = await self.check_connection()

        if connected:
            client = self._build_client()
            try:
                await self._ensure_bank(client)
                resp = await client.arecall(
                    bank_id=self.settings.hindsight_bank_id,
                    query=query,
                    max_tokens=2048,
                    budget="mid",
                )
                for item in (resp.results or [])[:limit]:
                    score_val = None
                    if getattr(item, "scores", None) is not None:
                        score_val = getattr(item.scores, "combined", None) or getattr(item.scores, "semantic", None)
                    recalled.append(
                        RecalledMemoryItem(
                            memory_id=item.id,
                            text=item.text,
                            memory_type=item.type or "experience",
                            relevance_score=float(score_val) if score_val is not None else None,
                            retained_at=item.mentioned_at,
                            source="hindsight",
                            influence_note="Retrieved from live Hindsight persistent memory bank.",
                        )
                    )
                if recalled:
                    db.add(
                        MemoryEventModel(
                            event_type="recall",
                            memory_type="recall_query",
                            description=f"Recalled {len(recalled)} live Hindsight memory item(s) for scan/query context.",
                            influence_description=f"Query: {query[:140]}",
                            source="hindsight",
                            is_synthetic=False,
                        )
                    )
                    db.commit()
                return recalled, True, None
            except Exception as exc:
                err = f"Hindsight recall failed ({exc}); fell back to local demo memory timeline."
                logger.warning(err)
            finally:
                try:
                    await client.aclose()
                except Exception:
                    pass

        # Clearly labelled Demo Mode fallback (never claims to be real Hindsight)
        recalled = self._demo_local_recall(db, query, limit=limit)
        if recalled:
            db.add(
                MemoryEventModel(
                    event_type="recall",
                    memory_type="demo_recall",
                    description=f"[Demo Fallback] Matched {len(recalled)} local audit memory item(s) (Hindsight offline).",
                    influence_description=f"Query: {query[:140]}",
                    source="demo_local",
                    is_synthetic=all(r.memory_id.startswith("MEM-DEMO") for r in recalled),
                )
            )
            db.commit()
        return recalled, False, err

    async def retain_memory(
        self,
        db: Session,
        content: str,
        context: str,
        memory_type: str,
        related_incident_id: Optional[str] = None,
        influence_description: str = "",
        tags: Optional[List[str]] = None,
        metadata: Optional[Dict[str, str]] = None,
    ) -> Tuple[Optional[str], bool, Optional[str]]:
        """STEP 5 & 6: RETAIN privacy-safe incident/feedback knowledge in Hindsight."""
        connected, err = await self.check_connection()
        external_id: Optional[str] = None
        source = "demo_local"

        if connected:
            client = self._build_client()
            try:
                await self._ensure_bank(client)
                resp = await client.aretain(
                    bank_id=self.settings.hindsight_bank_id,
                    content=content,
                    context=context,
                    document_id=related_incident_id,
                    tags=tags or [memory_type],
                    metadata=metadata or {"memory_type": memory_type},
                )
                external_id = resp.operation_id or (resp.operation_ids[0] if resp.operation_ids else None) or related_incident_id
                source = "hindsight"
            except Exception as exc:
                connected = False
                err = f"Hindsight retain failed ({exc}); recorded in local demo audit log instead."
                logger.warning(err)
            finally:
                try:
                    await client.aclose()
                except Exception:
                    pass

        event = MemoryEventModel(
            event_type="feedback" if "feedback" in memory_type or "false_positive" in memory_type or "remediation" in memory_type else "retain",
            memory_type=memory_type,
            description=content,
            related_incident_id=related_incident_id,
            influence_description=influence_description or "Informs future risk classification and remediation advice.",
            source=source,
            external_memory_id=external_id,
            is_synthetic=False,
        )
        db.add(event)
        db.commit()
        db.refresh(event)
        return event.id, connected, err

    async def reflect_memories(
        self,
        query: str,
        context: Optional[str] = None,
    ) -> Tuple[Optional[str], bool, Optional[str]]:
        """Use Hindsight's reflect capability to synthesize insights across accumulated memories."""
        connected, err = await self.check_connection()
        if not connected:
            return None, False, err

        client = self._build_client()
        try:
            await self._ensure_bank(client)
            resp = await client.areflect(
                bank_id=self.settings.hindsight_bank_id,
                query=query,
                budget="low",
                context=context,
            )
            return resp.text, True, None
        except Exception as exc:
            msg = f"Hindsight reflect failed: {exc}"
            logger.warning(msg)
            return None, False, msg
        finally:
            try:
                await client.aclose()
            except Exception:
                pass

    def _demo_local_recall(self, db: Session, query: str, limit: int = 5) -> List[RecalledMemoryItem]:
        """Keyword-overlap lookup over local MemoryEventModel when Hindsight server is unavailable."""
        rows = (
            db.query(MemoryEventModel)
            .filter(MemoryEventModel.event_type.in_(["retain", "feedback"]))
            .order_by(MemoryEventModel.created_at.desc())
            .all()
        )
        if not rows:
            return []

        tokens = {
            t
            for t in re.findall(r"[a-z0-9_]{3,}", query.lower())
            if t not in {"the", "and", "for", "with", "that", "this", "from", "have", "what", "our", "are", "was"}
        }
        # Expand helpful security synonyms for demo fallback matching
        if "aws" in tokens or "akia" in tokens or "key" in tokens or "token" in tokens:
            tokens.update({"aws", "credential", "key", "access", "rotat"})
        if "ssn" in tokens or "email" in tokens or "customer" in tokens or "pii" in tokens:
            tokens.update({"pii", "customer", "email", "ssn"})

        scored: List[Tuple[float, MemoryEventModel]] = []
        for row in rows:
            haystack = f"{row.description} {row.memory_type} {row.influence_description}".lower()
            if not tokens:
                scored.append((0.4, row))
                continue
            hits = sum(1 for tok in tokens if tok in haystack)
            if hits > 0:
                score = min(0.99, 0.35 + (hits / max(len(tokens), 1)) * 0.6)
                scored.append((score, row))

        scored.sort(key=lambda pair: (pair[0], pair[1].created_at), reverse=True)

        results: List[RecalledMemoryItem] = []
        for score, row in scored[:limit]:
            if score < 0.55:
                continue
            results.append(
                RecalledMemoryItem(
                    memory_id=row.id,
                    text=row.description,
                    memory_type=row.memory_type,
                    relevance_score=round(score, 2),
                    retained_at=row.created_at.isoformat(),
                    source="demo_local",
                    influence_note=row.influence_description,
                )
            )
        return results
