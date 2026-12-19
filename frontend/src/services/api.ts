import type {
  AssistantResponse,
  DashboardAnalytics,
  FeedbackType,
  Incident,
  LiveDemoComparison,
  MemoryOverview,
  Policy,
  ScanResponse,
  Severity,
  SourceType,
  SystemStatus,
} from "@/types";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "/api";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      ...(options?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(options?.headers || {}),
    },
    ...options,
  });

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      detail = data.detail || data.message || detail;
    } catch {
      // ignore json parse failure
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getStatus: () => request<SystemStatus>("/settings/status"),
  testHindsightConnection: () => request<{ connected: boolean; detail: string }>("/settings/test-hindsight", { method: "POST" }),
  configureHindsight: (payload: { base_url: string; api_key: string; bank_id: string }) =>
    request<{ saved: boolean; connected: boolean; detail: string }>(
      "/settings/hindsight",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),
  configureGroq: (payload: { api_key: string; model: string }) =>
    request<{ saved: boolean; configured: boolean; groq_model: string }>(
      "/settings/groq",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),
  resetDemoData: () => request<{ message: string }>("/settings/reset-demo", { method: "POST" }),

  getAnalytics: () => request<DashboardAnalytics>("/analytics/dashboard"),

  scanText: (payload: {
    content: string;
    source_type: SourceType;
    title?: string;
    use_memory?: boolean;
    retain_memory?: boolean;
    save_incident?: boolean;
  }) =>
    request<ScanResponse>("/scan", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  scanFile: (formData: FormData) =>
    request<ScanResponse>("/scan/upload", {
      method: "POST",
      body: formData,
    }),

  getIncidents: (params?: { severity?: string; status?: string; include_synthetic?: boolean }) => {
    const search = new URLSearchParams();
    if (params?.severity) search.set("severity", params.severity);
    if (params?.status) search.set("status", params.status);
    if (params?.include_synthetic !== undefined) {
      search.set("include_synthetic", String(params.include_synthetic));
    }
    const qs = search.toString();
    return request<Incident[]>(`/incidents${qs ? `?${qs}` : ""}`);
  },

  getSimilarIncidents: (incidentId: string) => request<Incident[]>(`/incidents/${incidentId}/similar`),

  submitFeedback: (
    incidentId: string,
    payload: { feedback_type: FeedbackType; notes: string; author?: string }
  ) =>
    request<Incident>(`/incidents/${incidentId}/feedback`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getMemoryOverview: () => request<MemoryOverview>("/memory/overview"),

  queryMemoryRecall: (query: string) =>
    request<{ mode: string; hindsight_connected: boolean; results: unknown[]; reflection?: string | null }>(
      "/memory/recall",
      {
        method: "POST",
        body: JSON.stringify({ query }),
      }
    ),

  askSentinel: (question: string, conversation_history: Array<{ role: string; content: string }>) =>
    request<AssistantResponse>("/assistant/query", {
      method: "POST",
      body: JSON.stringify({ question, conversation_history }),
    }),

  getPolicies: () => request<Policy[]>("/policies"),

  createPolicy: (payload: {
    name: string;
    description: string;
    category: string;
    severity_override: Severity;
    rule_keywords: string[];
    enabled: boolean;
  }) =>
    request<Policy>("/policies", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updatePolicy: (id: string, payload: Partial<Policy>) =>
    request<Policy>(`/policies/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  deletePolicy: (id: string) =>
    request<{ deleted: boolean }>(`/policies/${id}`, {
      method: "DELETE",
    }),

  runDemoComparison: (payload: { content: string; source_type: SourceType; title?: string }) =>
    request<LiveDemoComparison>("/demo/compare", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
