export type Severity = "Critical" | "High" | "Medium" | "Low";
export type SourceType = "ai_prompt" | "email" | "source_code" | "document" | "text";
export type IncidentStatus = "open" | "resolved" | "escalated" | "false_positive";
export type FeedbackType = "true_positive" | "false_positive" | "resolved" | "escalated";

export type NavPage =
  | "dashboard"
  | "scan"
  | "incidents"
  | "memory"
  | "assistant"
  | "policies"
  | "demo"
  | "settings";

export interface Finding {
  category: string;
  severity: Severity;
  masked_evidence: string;
  location: string;
  explanation: string;
  potential_consequences: string;
  recommended_remediation: string;
  confidence: number;
  detection_source: string;
}

export interface RecalledMemory {
  memory_id: string;
  text: string;
  memory_type: string;
  relevance_score?: number | null;
  retained_at?: string | null;
  source: string;
  influence_note?: string | null;
}

export interface MemoryActivitySummary {
  mode: "hindsight_live" | "demo_fallback" | "memory_disabled";
  hindsight_connected: boolean;
  recalled_count: number;
  retained_count: number;
  recalled_memories: RecalledMemory[];
  memory_influence_summary: string;
  retained_memory_id?: string | null;
  setup_notice?: string | null;
}

export interface ScanResponse {
  scan_id: string;
  incident_id?: string | null;
  overall_risk_score: number;
  overall_severity: Severity;
  summary: string;
  findings: Finding[];
  matched_policies: string[];
  recommended_actions: string[];
  previous_incident_matches: Array<{
    id: string;
    title: string;
    severity: string;
    status: string;
    risk_category: string;
    is_synthetic: boolean;
  }>;
  memory_activity: MemoryActivitySummary;
  analysis_engine: string;
  ai_disclaimer: string;
  created_at: string;
}

export interface FeedbackRecord {
  id: string;
  incident_id: string;
  feedback_type: string;
  notes: string;
  author: string;
  retained_to_hindsight: boolean;
  created_at: string;
}

export interface Incident {
  id: string;
  title: string;
  source_type: string;
  risk_category: string;
  severity: Severity;
  risk_score: number;
  description: string;
  masked_evidence: string;
  findings: Finding[];
  ai_recommendations: string[];
  status: IncidentStatus;
  is_synthetic: boolean;
  submitted_by: string;
  hindsight_memories_used: RecalledMemory[];
  feedback_history: FeedbackRecord[];
  created_at: string;
  updated_at: string;
}

export interface Policy {
  id: string;
  name: string;
  description: string;
  category: string;
  severity_override: Severity;
  rule_keywords: string[];
  enabled: boolean;
  is_synthetic: boolean;
  created_at: string;
}

export interface DashboardAnalytics {
  metrics: {
    total_scans: number;
    total_incidents: number;
    critical_incidents: number;
    high_risk_incidents: number;
    resolved_incidents: number;
    false_positives: number;
    open_incidents: number;
    escalated_incidents: number;
    synthetic_incidents: number;
    live_incidents: number;
    memories_retained: number;
    memory_recalls: number;
  };
  risk_distribution: Array<{ name: string; count: number }>;
  top_categories: Array<{ category: string; count: number }>;
  by_source_type: Array<{ source_type: string; count: number }>;
  incident_trends: Array<{ date: string; scans: number; incidents: number; critical: number }>;
  repeated_patterns: Array<{
    pattern: string;
    occurrences: number;
    resolved_count: number;
    dominant_source: string;
    highest_severity: string;
  }>;
}

export interface MemoryTimelineItem {
  id: string;
  description: string;
  memory_type: string;
  retained_at: string;
  related_incident_id?: string | null;
  influence_description: string;
  source: string;
  is_synthetic: boolean;
}

export interface MemoryOverview {
  hindsight_connected: boolean;
  mode: string;
  bank_id: string;
  total_memories_retained: number;
  total_memory_recalls: number;
  feedback_improvements_count: number;
  learned_preferences: string[];
  historical_patterns: Array<{
    category: string;
    count: number;
    resolved: number;
    false_positives: number;
  }>;
  frequently_detected_categories: Array<{ category: string; count: number }>;
  timeline: MemoryTimelineItem[];
  setup_instructions: string;
}

export interface AssistantResponse {
  answer: string;
  recalled_memories: RecalledMemory[];
  reflection_summary?: string | null;
  memory_mode: string;
  hindsight_connected: boolean;
  grounded_in_memory: boolean;
}

export interface SystemStatus {
  app_name: string;
  groq_connected: boolean;
  groq_model: string;
  hindsight_connected: boolean;
  hindsight_mode: string;
  hindsight_base_url: string;
  hindsight_bank_id: string;
  hindsight_api_key_configured: boolean;
  database_engine: string;
  hindsight_error?: string | null;
  setup_instructions: string;
}

export interface LiveDemoComparison {
  with_memory: ScanResponse;
  without_memory: ScanResponse;
  comparison_summary: string;
  is_illustrative_memory: boolean;
}
