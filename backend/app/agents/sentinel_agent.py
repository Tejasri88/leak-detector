"""Sentinel Orchestration Agent: SCAN -> RECALL -> ANALYZE -> RECOMMEND -> RETAIN -> LEARN."""
from __future__ import annotations

from datetime import datetime, timezone
import json
import uuid
from typing import Optional

from sqlalchemy.orm import Session

from app.agents.groq_analyzer import GroqAnalyzer
from app.database.models import AuditTrailModel, IncidentModel, ScanLogModel
from app.detection.rules import (
    compute_content_hash,
    redact_text_for_storage,
    run_deterministic_scan,
)
from app.memory.hindsight_service import HINDSIGHT_SETUP_INSTRUCTIONS, HindsightMemoryService
from app.models.schemas import (
    FeedbackType,
    IncidentSchema,
    MemoryActivitySummary,
    RecalledMemoryItem,
    ScanRequest,
    ScanResponse,
    Severity,
)
from app.services.analytics_service import get_dashboard_analytics
from app.services.incident_service import (
    find_similar_incidents,
    get_incident,
    list_incidents,
    record_feedback,
)
from app.services.policy_service import list_policies, match_policies


class SentinelAgent:
    """Coordinates deterministic detection, Hindsight memory, Groq analysis, and feedback learning."""

    def __init__(self) -> None:
        self.analyzer = GroqAnalyzer()
        self.memory = HindsightMemoryService()

    async def execute_scan(self, db: Session, request: ScanRequest) -> ScanResponse:
        """Run the full 5-step security scan pipeline."""
        now = datetime.now(timezone.utc)
        scan_id = f"SCN-{uuid.uuid4().hex[:8].upper()}"

        # STEP 1: SCAN (Deterministic rules + policy matching + prompt injection detection)
        det_findings, injection_detected = run_deterministic_scan(request.content)
        policies = list_policies(db, enabled_only=True)
        detected_cats = list({f.category for f in det_findings})
        matched_policies = match_policies(request.content, detected_cats, policies)
        redacted_preview = redact_text_for_storage(request.content, max_len=280)

        # STEP 2: RECALL (Query Hindsight for similar incidents, policies, and feedback)
        recalled_memories: list[RecalledMemoryItem] = []
        hindsight_connected = False
        setup_notice: Optional[str] = None

        if request.use_memory:
            recall_query = self._build_recall_query(request, det_findings, redacted_preview)
            recalled_memories, hindsight_connected, err = await self.memory.recall_memories(
                db=db, query=recall_query, limit=5
            )
            if not hindsight_connected:
                setup_notice = err or HINDSIGHT_SETUP_INSTRUCTIONS
            memory_mode = "hindsight_live" if hindsight_connected else "demo_fallback"
        else:
            hindsight_connected_check, _ = await self.memory.check_connection()
            hindsight_connected = hindsight_connected_check
            memory_mode = "memory_disabled"
            setup_notice = "Memory recall disabled for baseline comparison."

        # STEP 3 & 4: ANALYZE & RECOMMEND (Groq LLM or deterministic synthesis with recalled memory)
        analysis = self.analyzer.analyze_content(
            content=request.content,
            source_type=request.source_type.value,
            deterministic_findings=det_findings,
            recalled_memories=recalled_memories,
            matched_policies=matched_policies,
            injection_detected=injection_detected,
        )

        findings = analysis["findings"]
        overall_severity: Severity = analysis["overall_severity"]
        overall_score: int = analysis["overall_risk_score"]
        recommendations: list[str] = analysis["recommended_actions"]

        primary_category = (
            findings[0].category
            if findings
            else (matched_policies[0].category if matched_policies else "Confidential Documents")
        )

        # Find historical incidents in SQLite for side-by-side reference
        similar_incidents = find_similar_incidents(db, primary_category, limit=3)
        previous_matches = [
            {
                "id": inc.id,
                "title": inc.title,
                "severity": inc.severity.value,
                "status": inc.status.value,
                "risk_category": inc.risk_category,
                "is_synthetic": inc.is_synthetic,
            }
            for inc in similar_incidents
        ]

        # Persist incident if significant risk detected and save_incident=True
        incident_id: Optional[str] = None
        if request.save_incident and (findings or matched_policies or overall_score >= 45):
            masked_evidence = ", ".join(f.masked_evidence for f in findings[:3]) if findings else redacted_preview[:120]
            inc_title = (request.title or "").strip() or f"{primary_category} Exposure in {request.source_type.value.replace('_', ' ').title()}"
            inc_row = IncidentModel(
                title=inc_title[:190],
                source_type=request.source_type.value,
                risk_category=primary_category,
                severity=overall_severity.value,
                risk_score=overall_score,
                description=analysis["summary"],
                masked_evidence=masked_evidence,
                content_sha256=compute_content_hash(request.content),
                findings_json=json.dumps([f.model_dump() for f in findings]),
                recommendations_json=json.dumps(recommendations),
                memories_used_json=json.dumps([m.model_dump() for m in recalled_memories]),
                status="open",
                is_synthetic=False,
                submitted_by=request.submitted_by,
            )
            db.add(inc_row)
            db.flush()
            incident_id = inc_row.id

        # STEP 5: RETAIN (Save privacy-safe incident summary to Hindsight)
        retained_memory_id: Optional[str] = None
        retained_count = 0
        if request.retain_memory and (findings or overall_score >= 45):
            safe_summary = (
                f"Security incident ({incident_id or scan_id}) via {request.source_type.value}: "
                f"Category={primary_category}, Severity={overall_severity.value}, RiskScore={overall_score}. "
                f"Masked indicators: {', '.join(f.masked_evidence for f in findings[:3]) or 'contextual'}. "
                f"Summary: {analysis['summary']} "
                f"Recommended remediation: {recommendations[0] if recommendations else 'Review and redact.'}"
            )
            retained_memory_id, retained_live, retain_err = await self.memory.retain_memory(
                db=db,
                content=safe_summary,
                context=f"knowledge_leak_scan:{request.source_type.value}",
                memory_type="incident_summary",
                related_incident_id=incident_id,
                influence_description=(
                    f"Future scans involving {primary_category} or {request.source_type.value} will recall "
                    "this incident context and remediation guidance."
                ),
                tags=[primary_category, overall_severity.value, request.source_type.value],
                metadata={
                    "category": primary_category,
                    "severity": overall_severity.value,
                    "source_type": request.source_type.value,
                },
            )
            if retained_memory_id:
                retained_count = 1
            if not retained_live and not setup_notice and retain_err:
                setup_notice = retain_err

        # Log scan telemetry & audit trail
        db.add(
            ScanLogModel(
                id=scan_id,
                source_type=request.source_type.value,
                risk_score=overall_score,
                severity=overall_severity.value,
                findings_count=len(findings),
                recalled_memories_count=len(recalled_memories),
                retained_memory=retained_count > 0,
                memory_mode=memory_mode,
                is_synthetic=False,
            )
        )
        db.add(
            AuditTrailModel(
                actor=request.submitted_by,
                action="knowledge_leak_scan",
                target_id=incident_id or scan_id,
                details=(
                    f"Scanned {request.source_type.value} (score={overall_score}, severity={overall_severity.value}, "
                    f"findings={len(findings)}, memory_mode={memory_mode})."
                ),
            )
        )
        db.commit()

        engine_suffix = "hindsight" if hindsight_connected else ("no_memory" if not request.use_memory else "demo_memory")
        analysis_engine = f"{analysis['engine']}+{engine_suffix}"

        return ScanResponse(
            scan_id=scan_id,
            incident_id=incident_id,
            overall_risk_score=overall_score,
            overall_severity=overall_severity,
            summary=analysis["summary"],
            findings=findings,
            matched_policies=[p.name for p in matched_policies],
            recommended_actions=recommendations,
            previous_incident_matches=previous_matches,
            memory_activity=MemoryActivitySummary(
                mode=memory_mode,
                hindsight_connected=hindsight_connected,
                recalled_count=len(recalled_memories),
                retained_count=retained_count,
                recalled_memories=recalled_memories,
                memory_influence_summary=analysis["memory_influence_summary"],
                retained_memory_id=retained_memory_id,
                setup_notice=setup_notice,
            ),
            analysis_engine=analysis_engine,
            created_at=now,
        )

    async def process_feedback(
        self,
        db: Session,
        incident_id: str,
        feedback_type: FeedbackType,
        notes: str,
        author: str,
    ) -> Optional[IncidentSchema]:
        """STEP 6: LEARN from analyst feedback and retain outcome in Hindsight."""
        incident = get_incident(db, incident_id)
        if not incident:
            return None

        if feedback_type == FeedbackType.FALSE_POSITIVE:
            mem_type = "false_positive_pattern"
            influence = (
                f"Teaches Sentinel to treat similar {incident.risk_category} contexts carefully "
                "and surface prior false-positive verification."
            )
        elif feedback_type == FeedbackType.RESOLVED:
            mem_type = "remediation_outcome"
            influence = (
                f"Reinforces successful resolution workflow for {incident.risk_category} "
                "so future similar leaks receive proven remediation guidance."
            )
        else:
            mem_type = "analyst_feedback"
            influence = f"Records analyst triage decision ({feedback_type.value}) for {incident.risk_category}."

        feedback_memory_text = (
            f"Analyst feedback on {incident.id} ({incident.risk_category}, {incident.severity.value}, "
            f"source={incident.source_type}): marked as {feedback_type.value}. "
            f"Masked evidence: {incident.masked_evidence}. "
            f"Resolution / triage notes: {notes or 'Confirmed by security analyst.'} "
            f"Previous recommendations: {'; '.join(incident.ai_recommendations[:2])}"
        )

        _, retained_live, _ = await self.memory.retain_memory(
            db=db,
            content=feedback_memory_text,
            context=f"analyst_feedback:{feedback_type.value}",
            memory_type=mem_type,
            related_incident_id=incident.id,
            influence_description=influence,
            tags=[feedback_type.value, incident.risk_category, incident.source_type],
            metadata={
                "incident_id": incident.id,
                "feedback_type": feedback_type.value,
                "category": incident.risk_category,
            },
        )

        return record_feedback(
            db=db,
            incident_id=incident_id,
            feedback_type=feedback_type,
            notes=notes,
            author=author,
            retained_to_hindsight=retained_live,
        )

    async def answer_assistant(
        self,
        db: Session,
        question: str,
        conversation_history: list[dict[str, str]],
    ) -> dict:
        """Query Hindsight recall + reflect before answering Sentinel assistant questions."""
        recalled, hindsight_connected, _ = await self.memory.recall_memories(
            db=db, query=question, limit=6
        )
        reflection_text, _, _ = await self.memory.reflect_memories(
            query=question,
            context="Answer as Sentinel, the enterprise security assistant, strictly grounded in stored incidents and feedback.",
        )

        analytics = get_dashboard_analytics(db)
        recent = list_incidents(db)[:5]
        recent_summary = "\n".join(
            f"- {inc.id} [{inc.severity.value} | {inc.status.value} | {'synthetic' if inc.is_synthetic else 'live'}]: "
            f"{inc.title} ({inc.risk_category})"
            for inc in recent
        )

        answer = self.analyzer.answer_assistant_query(
            question=question,
            recalled_memories=recalled,
            reflection_summary=reflection_text,
            org_stats=analytics["metrics"],
            recent_incidents_summary=recent_summary or "No incidents recorded.",
            conversation_history=conversation_history,
        )

        return {
            "answer": answer,
            "recalled_memories": recalled,
            "reflection_summary": reflection_text,
            "memory_mode": "hindsight_live" if hindsight_connected else "demo_fallback",
            "hindsight_connected": hindsight_connected,
            "grounded_in_memory": bool(recalled or reflection_text),
        }

    def _build_recall_query(self, request: ScanRequest, det_findings: list, redacted_preview: str) -> str:
        categories = ", ".join(sorted({f.category for f in det_findings}))
        if categories:
            return (
                f"Previous security incidents, false positives, and remediations for {categories} "
                f"in {request.source_type.value}: {redacted_preview[:180]}"
            )
        return f"Security incidents or policies related to {request.source_type.value}: {redacted_preview[:200]}"
