"""Pydantic request/response schemas for Invisible Knowledge Leak Detector."""
from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class Severity(str, Enum):
    CRITICAL = "Critical"
    HIGH = "High"
    MEDIUM = "Medium"
    LOW = "Low"


class SourceType(str, Enum):
    AI_PROMPT = "ai_prompt"
    EMAIL = "email"
    SOURCE_CODE = "source_code"
    DOCUMENT = "document"
    TEXT = "text"


class IncidentStatus(str, Enum):
    OPEN = "open"
    RESOLVED = "resolved"
    ESCALATED = "escalated"
    FALSE_POSITIVE = "false_positive"


class FeedbackType(str, Enum):
    TRUE_POSITIVE = "true_positive"
    FALSE_POSITIVE = "false_positive"
    RESOLVED = "resolved"
    ESCALATED = "escalated"


class RiskCategory(str, Enum):
    PII = "Personally Identifiable Information (PII)"
    API_KEYS = "API Keys & Access Tokens"
    CREDENTIALS = "Passwords & Credentials"
    FINANCIAL = "Financial Information"
    CUSTOMER_DATA = "Customer Confidential Information"
    PROPRIETARY_BUSINESS = "Proprietary Business Information"
    INTERNAL_STRATEGY = "Internal Company Strategy"
    SOURCE_CODE_IP = "Source Code & Intellectual Property"
    CONFIDENTIAL_DOCS = "Confidential Documents"


class FindingSchema(BaseModel):
    category: str
    severity: Severity
    masked_evidence: str
    location: str = "Content body"
    explanation: str
    potential_consequences: str
    recommended_remediation: str
    confidence: float = Field(ge=0.0, le=1.0)
    detection_source: str = "hybrid"  # deterministic | llm | hybrid


class RecalledMemoryItem(BaseModel):
    memory_id: str
    text: str
    memory_type: str = "experience"
    relevance_score: Optional[float] = None
    retained_at: Optional[str] = None
    source: str = "hindsight"  # hindsight | demo_local
    influence_note: Optional[str] = None


class MemoryActivitySummary(BaseModel):
    mode: str  # "hindsight_live" | "demo_fallback" | "memory_disabled"
    hindsight_connected: bool
    recalled_count: int = 0
    retained_count: int = 0
    recalled_memories: List[RecalledMemoryItem] = Field(default_factory=list)
    memory_influence_summary: str = ""
    retained_memory_id: Optional[str] = None
    setup_notice: Optional[str] = None


class ScanRequest(BaseModel):
    content: str = Field(..., min_length=1, max_length=200000)
    source_type: SourceType = SourceType.TEXT
    title: Optional[str] = None
    submitted_by: str = "security-analyst@company.local"
    use_memory: bool = True
    retain_memory: bool = True
    save_incident: bool = True


class ScanResponse(BaseModel):
    scan_id: str
    incident_id: Optional[str] = None
    overall_risk_score: int = Field(ge=0, le=100)
    overall_severity: Severity
    summary: str
    findings: List[FindingSchema] = Field(default_factory=list)
    matched_policies: List[str] = Field(default_factory=list)
    recommended_actions: List[str] = Field(default_factory=list)
    previous_incident_matches: List[Dict[str, Any]] = Field(default_factory=list)
    memory_activity: MemoryActivitySummary
    analysis_engine: str  # "groq+hindsight" | "groq+demo_memory" | "deterministic+demo_memory"
    ai_disclaimer: str = (
        "Detected evidence is extracted deterministically and masked; "
        "risk classifications and recommendations are AI-assisted assessments."
    )
    created_at: datetime


class FeedbackRequest(BaseModel):
    feedback_type: FeedbackType
    notes: str = ""
    author: str = "security-analyst@company.local"


class FeedbackRecordSchema(BaseModel):
    id: str
    incident_id: str
    feedback_type: str
    notes: str
    author: str
    retained_to_hindsight: bool
    created_at: datetime


class IncidentSchema(BaseModel):
    id: str
    title: str
    source_type: str
    risk_category: str
    severity: Severity
    risk_score: int
    description: str
    masked_evidence: str
    findings: List[FindingSchema] = Field(default_factory=list)
    ai_recommendations: List[str] = Field(default_factory=list)
    status: IncidentStatus
    is_synthetic: bool = False
    submitted_by: str
    hindsight_memories_used: List[RecalledMemoryItem] = Field(default_factory=list)
    feedback_history: List[FeedbackRecordSchema] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


class PolicyCreate(BaseModel):
    name: str = Field(..., min_length=3, max_length=120)
    description: str = Field(..., min_length=5, max_length=1000)
    category: str
    severity_override: Severity = Severity.HIGH
    rule_keywords: List[str] = Field(default_factory=list)
    enabled: bool = True


class PolicyUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    category: Optional[str] = None
    severity_override: Optional[Severity] = None
    rule_keywords: Optional[List[str]] = None
    enabled: Optional[bool] = None


class PolicySchema(BaseModel):
    id: str
    name: str
    description: str
    category: str
    severity_override: Severity
    rule_keywords: List[str] = Field(default_factory=list)
    enabled: bool
    is_synthetic: bool = False
    created_at: datetime


class AssistantQueryRequest(BaseModel):
    question: str = Field(..., min_length=2, max_length=4000)
    conversation_history: List[Dict[str, str]] = Field(default_factory=list)


class AssistantQueryResponse(BaseModel):
    answer: str
    recalled_memories: List[RecalledMemoryItem] = Field(default_factory=list)
    reflection_summary: Optional[str] = None
    memory_mode: str
    hindsight_connected: bool
    grounded_in_memory: bool


class MemoryTimelineItem(BaseModel):
    id: str
    description: str
    memory_type: str
    retained_at: datetime
    related_incident_id: Optional[str] = None
    influence_description: str
    source: str
    is_synthetic: bool = False


class MemoryOverviewResponse(BaseModel):
    hindsight_connected: bool
    mode: str
    bank_id: str
    total_memories_retained: int
    total_memory_recalls: int
    feedback_improvements_count: int
    learned_preferences: List[str]
    historical_patterns: List[Dict[str, Any]]
    frequently_detected_categories: List[Dict[str, Any]]
    timeline: List[MemoryTimelineItem]
    setup_instructions: str


class LiveDemoCompareRequest(BaseModel):
    content: str
    source_type: SourceType = SourceType.AI_PROMPT
    title: Optional[str] = None


class LiveDemoCompareResponse(BaseModel):
    with_memory: ScanResponse
    without_memory: ScanResponse
    comparison_summary: str
    is_illustrative_memory: bool
