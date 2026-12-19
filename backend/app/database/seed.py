"""Synthetic demonstration data seeder (clearly flagged with is_synthetic=True)."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
import json

from sqlalchemy.orm import Session

from app.database.models import (
    AuditTrailModel,
    FeedbackModel,
    IncidentModel,
    MemoryEventModel,
    PolicyModel,
    ScanLogModel,
)


def seed_database(db: Session) -> None:
    """Populate initial synthetic demonstration policies, incidents, scan logs, and memory events if DB is empty."""
    if db.query(PolicyModel).count() > 0 or db.query(IncidentModel).count() > 0:
        return

    now = datetime.now(timezone.utc)

    policies = [
        PolicyModel(
            id="POL-001",
            name="Zero Credentials in External AI Prompts",
            description="Never share API keys, cloud access tokens, database URIs, or private keys with external AI tools or public chatbots.",
            category="API Keys & Access Tokens",
            severity_override="Critical",
            rule_keywords_json=json.dumps(["AKIA", "api_key", "secret", "bearer", "sk-", "gsk_", "private key", "aws access key"]),
            enabled=True,
            is_synthetic=True,
            created_at=now - timedelta(days=30),
        ),
        PolicyModel(
            id="POL-002",
            name="Customer PII Protection Policy",
            description="Never expose customer personal information (SSNs, full names with emails, phone numbers, or payment cards) outside encrypted CRM boundaries.",
            category="Personally Identifiable Information (PII)",
            severity_override="Critical",
            rule_keywords_json=json.dumps(["ssn", "customer list", "email", "credit card", "pii", "phone"]),
            enabled=True,
            is_synthetic=True,
            created_at=now - timedelta(days=28),
        ),
        PolicyModel(
            id="POL-003",
            name="Pre-Release Financial Confidentiality",
            description="Never upload internal financial reports, unannounced quarterly earnings, ARR forecasts, or payroll spreadsheets to public AI platforms.",
            category="Financial Information",
            severity_override="High",
            rule_keywords_json=json.dumps(["ebitda", "revenue", "forecast", "earnings", "payroll", "valuation"]),
            enabled=True,
            is_synthetic=True,
            created_at=now - timedelta(days=25),
        ),
        PolicyModel(
            id="POL-004",
            name="Proprietary Source Code & IP Guardrail",
            description="Never expose confidential source code, proprietary algorithms, or internal network hostnames to third-party services without zero-data-retention guarantees.",
            category="Source Code & Intellectual Property",
            severity_override="High",
            rule_keywords_json=json.dumps(["proprietary", ".internal", "algorithm", "patent", "trade secret"]),
            enabled=True,
            is_synthetic=True,
            created_at=now - timedelta(days=20),
        ),
        PolicyModel(
            id="POL-005",
            name="M&A & Corporate Strategy Isolation",
            description="Keep acquisition targets, board memos, and strategic roadmap documents strictly inside restricted executive workspaces.",
            category="Internal Company Strategy",
            severity_override="High",
            rule_keywords_json=json.dumps(["acquisition", "merger", "m&a", "board eyes only", "project apollo", "term sheet"]),
            enabled=True,
            is_synthetic=True,
            created_at=now - timedelta(days=18),
        ),
    ]
    db.add_all(policies)

    incidents = [
        IncidentModel(
            id="INC-DEMO-101",
            title="[Synthetic] Production Stripe Key in Debug Prompt",
            source_type="ai_prompt",
            risk_category="API Keys & Access Tokens",
            severity="Critical",
            risk_score=95,
            description="Synthetic demo incident: Engineer pasted a masked payment gateway secret key into an external AI debugging prompt.",
            masked_evidence="sk_l••••••••9F2A",
            content_sha256="synthetic-hash-101",
            findings_json=json.dumps([
                {
                    "category": "API Keys & Access Tokens",
                    "severity": "Critical",
                    "masked_evidence": "sk_l••••••••9F2A",
                    "location": "Line 4, char 112",
                    "explanation": "Payment gateway secret key detected inside external AI prompt.",
                    "potential_consequences": "Unauthorized charge operations and exposure of customer payment records.",
                    "recommended_remediation": "Roll the Stripe secret key immediately, audit webhook/charge logs, and enforce pre-commit secret scanning.",
                    "confidence": 0.98,
                    "detection_source": "deterministic",
                }
            ]),
            recommendations_json=json.dumps([
                "Immediately roll the exposed payment gateway secret key.",
                "Review API audit logs for anomalous transactions over the last 24 hours.",
                "Use environment variable placeholders when prompting external LLMs.",
            ]),
            memories_used_json=json.dumps([]),
            status="resolved",
            is_synthetic=True,
            submitted_by="dev-payments@demo.company",
            created_at=now - timedelta(days=11, hours=4),
            updated_at=now - timedelta(days=11, hours=2),
        ),
        IncidentModel(
            id="INC-DEMO-102",
            title="[Synthetic] Customer Export CSV with PII in Email",
            source_type="email",
            risk_category="Personally Identifiable Information (PII)",
            severity="Critical",
            risk_score=91,
            description="Synthetic demo incident: Outbound email contained customer email addresses and masked tax IDs attached for vendor troubleshooting.",
            masked_evidence="ma••••@enterprise-client.io, •••-••-4821",
            content_sha256="synthetic-hash-102",
            findings_json=json.dumps([
                {
                    "category": "Personally Identifiable Information (PII)",
                    "severity": "Critical",
                    "masked_evidence": "•••-••-4821",
                    "location": "Line 12, char 340",
                    "explanation": "Customer SSN and multiple corporate email addresses found in outbound vendor email.",
                    "potential_consequences": "GDPR/CCPA breach notification obligations and loss of enterprise client trust.",
                    "recommended_remediation": "Recall or purge email thread, notify privacy compliance lead, and share anonymized synthetic IDs instead.",
                    "confidence": 0.94,
                    "detection_source": "hybrid",
                }
            ]),
            recommendations_json=json.dumps([
                "Require anonymized customer IDs for vendor support tickets.",
                "Notify Data Protection Officer to assess external recipient deletion.",
            ]),
            memories_used_json=json.dumps([]),
            status="resolved",
            is_synthetic=True,
            submitted_by="support-ops@demo.company",
            created_at=now - timedelta(days=8, hours=6),
            updated_at=now - timedelta(days=8, hours=1),
        ),
        IncidentModel(
            id="INC-DEMO-103",
            title="[Synthetic] Unannounced Q4 ARR & EBITDA Forecast",
            source_type="document",
            risk_category="Financial Information",
            severity="High",
            risk_score=82,
            description="Synthetic demo incident: Draft board summary containing unannounced Q4 ARR figures submitted for executive summarization.",
            masked_evidence="Q4 2026 ARR: $48.2M, EBITDA margin 22.4%",
            content_sha256="synthetic-hash-103",
            findings_json=json.dumps([
                {
                    "category": "Financial Information",
                    "severity": "High",
                    "masked_evidence": "Q4 2026 ARR: $48.2M",
                    "location": "Line 3, char 48",
                    "explanation": "Non-public quarterly revenue and profitability forecast detected.",
                    "potential_consequences": "Premature financial disclosure and insider compliance risk.",
                    "recommended_remediation": "Restrict summary generation to approved internal enterprise AI instances.",
                    "confidence": 0.89,
                    "detection_source": "hybrid",
                }
            ]),
            recommendations_json=json.dumps([
                "Move document to Finance Restricted Vault.",
                "Use approved zero-retention internal LLM endpoint for financial summarization.",
            ]),
            memories_used_json=json.dumps([]),
            status="open",
            is_synthetic=True,
            submitted_by="fpna-team@demo.company",
            created_at=now - timedelta(days=5, hours=3),
            updated_at=now - timedelta(days=5, hours=3),
        ),
        IncidentModel(
            id="INC-DEMO-104",
            title="[Synthetic] Proprietary Fraud Scoring Snippet & Internal Host",
            source_type="source_code",
            risk_category="Source Code & Intellectual Property",
            severity="High",
            risk_score=76,
            description="Synthetic demo incident: Core anomaly-scoring weights and internal microservice hostname pasted into public code assistant.",
            masked_evidence="https://risk-engine.internal.corp",
            content_sha256="synthetic-hash-104",
            findings_json=json.dumps([
                {
                    "category": "Source Code & Intellectual Property",
                    "severity": "High",
                    "masked_evidence": "https://risk-engine.internal.corp",
                    "location": "Line 8, char 195",
                    "explanation": "Internal microservice topology and proprietary scoring logic detected.",
                    "potential_consequences": "Exposure of intellectual property and internal network reconnaissance data.",
                    "recommended_remediation": "Abstract internal hostnames and proprietary thresholds before asking external assistants for refactoring.",
                    "confidence": 0.86,
                    "detection_source": "hybrid",
                }
            ]),
            recommendations_json=json.dumps([
                "Replace internal endpoints with example.internal before external queries.",
                "Use enterprise-licensed IDE copilot with zero retention enabled.",
            ]),
            memories_used_json=json.dumps([]),
            status="escalated",
            is_synthetic=True,
            submitted_by="ml-platform@demo.company",
            created_at=now - timedelta(days=3, hours=7),
            updated_at=now - timedelta(days=3, hours=2),
        ),
        IncidentModel(
            id="INC-DEMO-105",
            title="[Synthetic] Project Apollo Acquisition Term Sheet Draft",
            source_type="text",
            risk_category="Internal Company Strategy",
            severity="High",
            risk_score=84,
            description="Synthetic demo incident: Confidential M&A evaluation notes for Project Apollo pasted for grammar polishing.",
            masked_evidence="Project Apollo acquisition bid evaluation",
            content_sha256="synthetic-hash-105",
            findings_json=json.dumps([
                {
                    "category": "Internal Company Strategy",
                    "severity": "High",
                    "masked_evidence": "Project Apollo acquisition bid evaluation",
                    "location": "Line 1, char 0",
                    "explanation": "Confidential corporate acquisition target and valuation strategy detected.",
                    "potential_consequences": "Deal leakage, competitive counter-bidding, and NDA violation.",
                    "recommended_remediation": "Remove deal codenames and counterparty details; escalate to Legal & CorpDev.",
                    "confidence": 0.88,
                    "detection_source": "hybrid",
                }
            ]),
            recommendations_json=json.dumps([
                "Escalate to Corporate Development and Information Security.",
                "Enforce DLP warning banner for M&A codenames.",
            ]),
            memories_used_json=json.dumps([]),
            status="open",
            is_synthetic=True,
            submitted_by="strategy@demo.company",
            created_at=now - timedelta(days=1, hours=5),
            updated_at=now - timedelta(days=1, hours=5),
        ),
        IncidentModel(
            id="INC-DEMO-106",
            title="[Synthetic] Placeholder Test Token in Documentation",
            source_type="source_code",
            risk_category="API Keys & Access Tokens",
            severity="Low",
            risk_score=22,
            description="Synthetic demo incident: Example documentation snippet flagged for review; confirmed non-production dummy string.",
            masked_evidence="pk_t••••••••0000",
            content_sha256="synthetic-hash-106",
            findings_json=json.dumps([
                {
                    "category": "API Keys & Access Tokens",
                    "severity": "Low",
                    "masked_evidence": "pk_t••••••••0000",
                    "location": "Line 2, char 28",
                    "explanation": "Token-like string in README documentation example.",
                    "potential_consequences": "Minimal; verified synthetic documentation example.",
                    "recommended_remediation": "Use explicit YOUR_API_KEY_HERE placeholder to prevent scanner noise.",
                    "confidence": 0.65,
                    "detection_source": "deterministic",
                }
            ]),
            recommendations_json=json.dumps([
                "Replace dummy token literal with YOUR_TOKEN_HERE in docs.",
            ]),
            memories_used_json=json.dumps([]),
            status="false_positive",
            is_synthetic=True,
            submitted_by="docs-team@demo.company",
            created_at=now - timedelta(days=2, hours=9),
            updated_at=now - timedelta(days=2, hours=6),
        ),
    ]
    db.add_all(incidents)

    feedbacks = [
        FeedbackModel(
            id="FBK-DEMO-1",
            incident_id="INC-DEMO-101",
            feedback_type="resolved",
            notes="Rotated Stripe key and verified zero unauthorized charges in billing logs.",
            author="secops-lead@demo.company",
            retained_to_hindsight=False,
            created_at=now - timedelta(days=11, hours=2),
        ),
        FeedbackModel(
            id="FBK-DEMO-2",
            incident_id="INC-DEMO-102",
            feedback_type="resolved",
            notes="Vendor confirmed attachment purge; updated support SOP to mask SSNs.",
            author="privacy-officer@demo.company",
            retained_to_hindsight=False,
            created_at=now - timedelta(days=8, hours=1),
        ),
        FeedbackModel(
            id="FBK-DEMO-3",
            incident_id="INC-DEMO-106",
            feedback_type="false_positive",
            notes="Confirmed synthetic README placeholder token (0000 suffix). Marked false positive to reduce alert fatigue.",
            author="appsec@demo.company",
            retained_to_hindsight=False,
            created_at=now - timedelta(days=2, hours=6),
        ),
    ]
    db.add_all(feedbacks)

    scan_logs = [
        ScanLogModel(id="SCN-DEMO-01", source_type="ai_prompt", risk_score=95, severity="Critical", findings_count=2, recalled_memories_count=0, retained_memory=True, memory_mode="demo_fallback", is_synthetic=True, created_at=now - timedelta(days=11)),
        ScanLogModel(id="SCN-DEMO-02", source_type="text", risk_score=12, severity="Low", findings_count=0, recalled_memories_count=1, retained_memory=False, memory_mode="demo_fallback", is_synthetic=True, created_at=now - timedelta(days=10)),
        ScanLogModel(id="SCN-DEMO-03", source_type="email", risk_score=91, severity="Critical", findings_count=2, recalled_memories_count=1, retained_memory=True, memory_mode="demo_fallback", is_synthetic=True, created_at=now - timedelta(days=8)),
        ScanLogModel(id="SCN-DEMO-04", source_type="source_code", risk_score=18, severity="Low", findings_count=0, recalled_memories_count=1, retained_memory=False, memory_mode="demo_fallback", is_synthetic=True, created_at=now - timedelta(days=7)),
        ScanLogModel(id="SCN-DEMO-05", source_type="document", risk_score=82, severity="High", findings_count=1, recalled_memories_count=2, retained_memory=True, memory_mode="demo_fallback", is_synthetic=True, created_at=now - timedelta(days=5)),
        ScanLogModel(id="SCN-DEMO-06", source_type="source_code", risk_score=76, severity="High", findings_count=2, recalled_memories_count=2, retained_memory=True, memory_mode="demo_fallback", is_synthetic=True, created_at=now - timedelta(days=3)),
        ScanLogModel(id="SCN-DEMO-07", source_type="source_code", risk_score=22, severity="Low", findings_count=1, recalled_memories_count=2, retained_memory=True, memory_mode="demo_fallback", is_synthetic=True, created_at=now - timedelta(days=2)),
        ScanLogModel(id="SCN-DEMO-08", source_type="text", risk_score=84, severity="High", findings_count=1, recalled_memories_count=3, retained_memory=True, memory_mode="demo_fallback", is_synthetic=True, created_at=now - timedelta(days=1)),
    ]
    db.add_all(scan_logs)

    memory_events = [
        MemoryEventModel(
            id="MEM-DEMO-01",
            event_type="retain",
            memory_type="incident_summary",
            description="[Synthetic Demo Memory] Payment key exposure in external AI prompt resolved by immediate key rotation and billing log review.",
            related_incident_id="INC-DEMO-101",
            influence_description="Reinforces Critical severity and key-rotation remediation playbook for future API token leaks in AI prompts.",
            source="demo_local",
            is_synthetic=True,
            created_at=now - timedelta(days=11, hours=2),
        ),
        MemoryEventModel(
            id="MEM-DEMO-02",
            event_type="retain",
            memory_type="remediation_outcome",
            description="[Synthetic Demo Memory] Vendor support emails containing customer CSVs frequently leak PII; anonymization SOP resolved INC-DEMO-102.",
            related_incident_id="INC-DEMO-102",
            influence_description="Adds mandatory DPO notification and synthetic-ID replacement guidance to email PII scans.",
            source="demo_local",
            is_synthetic=True,
            created_at=now - timedelta(days=8, hours=1),
        ),
        MemoryEventModel(
            id="MEM-DEMO-03",
            event_type="feedback",
            memory_type="false_positive_pattern",
            description="[Synthetic Demo Memory] Documentation examples ending in '0000' placeholder tokens were marked false positive in README snippets.",
            related_incident_id="INC-DEMO-106",
            influence_description="Lowers false-positive friction for explicit documentation placeholder patterns while recommending YOUR_TOKEN_HERE.",
            source="demo_local",
            is_synthetic=True,
            created_at=now - timedelta(days=2, hours=6),
        ),
    ]
    db.add_all(memory_events)

    db.add(
        AuditTrailModel(
            id="AUD-DEMO-01",
            actor="system-seeder",
            action="initialize_synthetic_demo_data",
            target_id="ALL",
            details="Seeded synthetic demonstration incidents, policies, and baseline timeline events.",
            created_at=now,
        )
    )

    db.commit()
