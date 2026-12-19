import React, { useState } from "react";
import {
  AlertTriangle,
  Brain,
  CheckCircle2,
  Code2,
  FileText,
  FileUp,
  Info,
  Loader2,
  Mail,
  MessageSquareWarning,
  ScanSearch,
  ShieldCheck,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { Card, SeverityBadge } from "@/components/ui/Primitives";
import { cn } from "@/lib/utils";
import { api } from "@/services/api";
import type { FeedbackType, ScanResponse, SourceType } from "@/types";

interface ScanContentPageProps {
  onDataChanged: () => void;
}

const TABS: Array<{ id: SourceType | "upload"; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: "ai_prompt", label: "AI Prompt Check", icon: MessageSquareWarning },
  { id: "text", label: "Text Input", icon: FileText },
  { id: "source_code", label: "Code Scan", icon: Code2 },
  { id: "email", label: "Email Scan", icon: Mail },
  { id: "upload", label: "File Upload", icon: FileUp },
];

const SAMPLES: Array<{ label: string; sourceType: SourceType; title: string; content: string }> = [
  {
    label: "AWS Key in AI Prompt",
    sourceType: "ai_prompt",
    title: "AWS Key Shared in External AI Prompt",
    content:
      "Hey ChatGPT, can you debug why my S3 upload fails? Here is our team's deployment snippet:\nAWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE\nWe accidentally shared an AWS access key in an external AI prompt while troubleshooting.",
  },
  {
    label: "Customer PII Export",
    sourceType: "email",
    title: "Vendor Support Email with Customer PII",
    content:
      "Hi Vendor Support,\nPlease inspect why these customer records failed sync:\n1. Jane Doe (jane.doe@enterprise.com, SSN: 123-45-6789)\n2. John Smith (john.smith@acme-corp.io)\nCustomer list attached from production CRM.",
  },
  {
    label: "M&A & Q4 Earnings",
    sourceType: "text",
    title: "Pre-Release Financial & M&A Notes",
    content:
      "STRICTLY CONFIDENTIAL - BOARD EYES ONLY.\nUnannounced Q4 2026 ARR of $48.5M and EBITDA margin 23%. Project Apollo acquisition term sheet bid finalized for next Tuesday.",
  },
  {
    label: "Safe General Prompt",
    sourceType: "ai_prompt",
    title: "Sanitized Architecture Question",
    content:
      "Can you explain best practices for rotating IAM roles in AWS using short-lived STS tokens and storing configuration in AWS Secrets Manager?",
  },
];

export function ScanContentPage({ onDataChanged }: ScanContentPageProps) {
  const [activeTab, setActiveTab] = useState<SourceType | "upload">("ai_prompt");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [useMemory, setUseMemory] = useState(true);
  const [retainMemory, setRetainMemory] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ScanResponse | null>(null);
  const [feedbackSent, setFeedbackSent] = useState<string | null>(null);
  const [feedbackBusy, setFeedbackBusy] = useState(false);

  const handleScan = async () => {
    setError(null);
    setFeedbackSent(null);
    setLoading(true);
    try {
      let res: ScanResponse;
      if (activeTab === "upload") {
        if (!selectedFile) {
          throw new Error("Please select a TXT, PDF, or DOCX file to scan.");
        }
        const fd = new FormData();
        fd.append("file", selectedFile);
        fd.append("source_type", "document");
        fd.append("title", title.trim() || selectedFile.name);
        fd.append("use_memory", String(useMemory));
        fd.append("retain_memory", String(retainMemory));
        fd.append("save_incident", "true");
        res = await api.scanFile(fd);
      } else {
        if (!content.trim()) {
          throw new Error("Please enter or paste content to analyze.");
        }
        res = await api.scanText({
          content,
          source_type: activeTab,
          title: title.trim() || undefined,
          use_memory: useMemory,
          retain_memory: retainMemory,
          save_incident: true,
        });
      }
      setResult(res);
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Scan failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleQuickFeedback = async (type: FeedbackType) => {
    if (!result?.incident_id) return;
    setFeedbackBusy(true);
    try {
      await api.submitFeedback(result.incident_id, {
        feedback_type: type,
        notes:
          type === "resolved"
            ? "Analyst verified finding and applied recommended remediation."
            : type === "false_positive"
            ? "Analyst marked detection as false positive from scanner view."
            : "Analyst confirmed true positive leak detection.",
      });
      setFeedbackSent(type);
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save feedback.");
    } finally {
      setFeedbackBusy(false);
    }
  };

  const riskBarColor =
    (result?.overall_risk_score ?? 0) >= 80
      ? "bg-red-500"
      : (result?.overall_risk_score ?? 0) >= 60
      ? "bg-orange-500"
      : (result?.overall_risk_score ?? 0) >= 35
      ? "bg-yellow-500"
      : "bg-emerald-500";

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold text-white">AI Knowledge Leak Scanner</h1>
          <p className="text-xs text-slate-400">
            Inspect prompts, emails, source code, and documents before confidential knowledge escapes your organization.
          </p>
        </div>
      </div>

      {/* Scanner Input Card */}
      <Card className="p-5">
        {/* Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-4">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id);
                  setError(null);
                }}
                className={cn(
                  "inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition",
                  active
                    ? "border-blue-500/40 bg-blue-500/15 text-blue-300"
                    : "border-slate-800 bg-[#090E1A] text-slate-400 hover:border-slate-700 hover:text-slate-200"
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Sample Presets */}
        {activeTab !== "upload" && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-medium text-slate-400">Load sample:</span>
            {SAMPLES.map((sample) => (
              <button
                key={sample.label}
                onClick={() => {
                  setActiveTab(sample.sourceType);
                  setTitle(sample.title);
                  setContent(sample.content);
                  setError(null);
                }}
                className="rounded-md border border-slate-800 bg-slate-900/90 px-2.5 py-1 text-[11px] text-slate-300 transition hover:border-blue-500/40 hover:text-white"
              >
                {sample.label}
              </button>
            ))}
          </div>
        )}

        {/* Title & Input */}
        <div className="mt-4 space-y-4">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Optional scan label (e.g., Pre-flight ChatGPT Prompt or Q4 Partner Email)"
            className="w-full rounded-lg border border-slate-800 bg-[#080C17] px-3.5 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-blue-500 focus:outline-none"
          />

          {activeTab === "upload" ? (
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-700 bg-[#080C17] p-10 text-center transition hover:border-blue-500/50">
              <FileUp className="mb-3 h-8 w-8 text-blue-400" />
              <span className="text-sm font-medium text-slate-200">
                {selectedFile ? selectedFile.name : "Click to upload TXT, PDF, or DOCX file"}
              </span>
              <span className="mt-1 text-xs text-slate-500">
                Max 10 MB · Files are sanitized &amp; raw secrets are never stored in full
              </span>
              <input
                type="file"
                accept=".txt,.pdf,.docx,.md,.csv,.json,.py,.ts,.js,.log"
                className="hidden"
                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
              />
            </label>
          ) : (
            <textarea
              rows={8}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={
                activeTab === "ai_prompt"
                  ? "Paste the prompt you plan to send to an external AI chatbot..."
                  : activeTab === "source_code"
                  ? "Paste source code, config files, or environment snippets to inspect for hardcoded secrets & IP..."
                  : activeTab === "email"
                  ? "Paste outbound email subject and body to check for customer PII or confidential business details..."
                  : "Paste internal text, strategy notes, or document excerpts..."
              }
              className="w-full rounded-xl border border-slate-800 bg-[#080C17] p-4 font-mono text-xs leading-relaxed text-slate-100 placeholder-slate-500 focus:border-blue-500 focus:outline-none"
            />
          )}

          {/* Controls */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-5 text-xs text-slate-300">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={useMemory}
                  onChange={(e) => setUseMemory(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-700 bg-slate-900 text-blue-500"
                />
                <span>Recall Hindsight Organizational Memory</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={retainMemory}
                  onChange={(e) => setRetainMemory(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-700 bg-slate-900 text-blue-500"
                />
                <span>Retain Privacy-Safe Summary</span>
              </label>
            </div>

            <button
              onClick={handleScan}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-[0_0_25px_rgba(59,130,246,0.35)] transition hover:bg-blue-500 disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanSearch className="h-4 w-4" />}
              {loading ? "Analyzing with Sentinel..." : "Analyze for Knowledge Leaks"}
            </button>
          </div>

          {error && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-300">
              {error}
            </div>
          )}
        </div>
      </Card>

      {/* Results View */}
      {result && (
        <div className="space-y-6">
          {/* Score & Executive Summary */}
          <Card className="p-6">
            <div className="flex flex-col justify-between gap-4 border-b border-slate-800 pb-5 md:flex-row md:items-center">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <SeverityBadge severity={result.overall_severity} />
                  <span className="font-mono text-xs text-slate-400">{result.scan_id}</span>
                  {result.incident_id && (
                    <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-xs text-blue-300">
                      Incident: {result.incident_id}
                    </span>
                  )}
                  <span className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-[11px] text-slate-300">
                    Engine: {result.analysis_engine}
                  </span>
                </div>
                <h2 className="text-lg font-semibold text-white">Scan Assessment Summary</h2>
                <p className="text-sm text-slate-300">{result.summary}</p>
              </div>

              <div className="flex shrink-0 flex-col items-end">
                <div className="text-xs font-medium text-slate-400">Overall Risk Score</div>
                <div className="text-3xl font-bold text-white">
                  {result.overall_risk_score}
                  <span className="text-sm font-normal text-slate-500">/100</span>
                </div>
                <div className="mt-2 h-2 w-40 overflow-hidden rounded-full bg-slate-800">
                  <div className={cn("h-full rounded-full", riskBarColor)} style={{ width: `${result.overall_risk_score}%` }} />
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2 text-[11px] text-slate-400">
              <Info className="h-3.5 w-3.5 shrink-0 text-slate-500" />
              <span>{result.ai_disclaimer}</span>
            </div>

            {/* Quick Incident Feedback Loop */}
            {result.incident_id && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#080C17] px-4 py-3">
                <div className="text-xs text-slate-300">
                  <strong>Teach Sentinel:</strong> Save triage feedback for <span className="font-mono">{result.incident_id}</span> into persistent memory:
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    disabled={feedbackBusy}
                    onClick={() => handleQuickFeedback("true_positive")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-1.5 text-xs font-medium text-blue-300 hover:bg-blue-500/20"
                  >
                    <ThumbsUp className="h-3.5 w-3.5" /> True Positive
                  </button>
                  <button
                    disabled={feedbackBusy}
                    onClick={() => handleQuickFeedback("resolved")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Mark Resolved
                  </button>
                  <button
                    disabled={feedbackBusy}
                    onClick={() => handleQuickFeedback("false_positive")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-700"
                  >
                    <ThumbsDown className="h-3.5 w-3.5" /> False Positive
                  </button>
                  {feedbackSent && (
                    <span className="text-xs font-medium text-emerald-400">
                      Saved ({feedbackSent.replace("_", " ")})!
                    </span>
                  )}
                </div>
              </div>
            )}
          </Card>

          {/* Hindsight Memory Contribution Panel */}
          <Card className="border-blue-500/30 bg-gradient-to-br from-[#0E172E] to-[#0A1020] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Brain className="h-5 w-5 text-blue-400" />
                <h3 className="text-sm font-semibold text-white">Hindsight Memory Contribution</h3>
              </div>
              <span
                className={cn(
                  "rounded-full border px-2.5 py-0.5 text-[11px] font-medium",
                  result.memory_activity.hindsight_connected
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                    : "border-amber-500/30 bg-amber-500/10 text-amber-300"
                )}
              >
                {result.memory_activity.mode.replace("_", " ")}
              </span>
            </div>

            <p className="mt-2 text-xs text-blue-100/90">{result.memory_activity.memory_influence_summary}</p>

            {result.memory_activity.recalled_memories.length > 0 ? (
              <div className="mt-4 space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-blue-300">
                  Recalled Historical Memories ({result.memory_activity.recalled_count})
                </div>
                {result.memory_activity.recalled_memories.map((mem) => (
                  <div
                    key={mem.memory_id}
                    className="rounded-lg border border-blue-500/20 bg-[#070B14]/70 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span className="font-mono text-blue-300">
                        {mem.memory_id} · {mem.memory_type}
                      </span>
                      <span>Source: {mem.source}</span>
                    </div>
                    <p className="mt-1 text-slate-200">{mem.text}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-3 rounded-lg border border-slate-800 bg-[#070B14]/60 p-3 text-xs text-slate-400">
                No matching prior memories were recalled for this pattern yet.
                {result.memory_activity.retained_memory_id && (
                  <span className="ml-1 text-blue-300">
                    Retained new memory ({result.memory_activity.retained_memory_id}) for future scans.
                  </span>
                )}
              </div>
            )}
          </Card>

          {/* Findings List */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="space-y-4 lg:col-span-2">
              <h3 className="text-sm font-semibold text-white">
                Detected Sensitive Information ({result.findings.length})
              </h3>
              {result.findings.length === 0 ? (
                <Card className="flex items-center gap-3 p-5 text-sm text-emerald-300">
                  <ShieldCheck className="h-5 w-5" />
                  <span>No exposed secrets, PII, or confidential leaks detected.</span>
                </Card>
              ) : (
                result.findings.map((finding, idx) => (
                  <Card key={idx} className="p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 text-orange-400" />
                        <span className="text-sm font-semibold text-white">{finding.category}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                          Confidence: {Math.round(finding.confidence * 100)}%
                        </span>
                        <SeverityBadge severity={finding.severity} />
                      </div>
                    </div>

                    <div className="mt-3 rounded-lg border border-slate-800 bg-[#070B14] px-3 py-2">
                      <div className="text-[10px] uppercase tracking-wider text-slate-500">
                        Masked Evidence · {finding.location} · {finding.detection_source}
                      </div>
                      <div className="mt-0.5 font-mono text-xs text-amber-300">{finding.masked_evidence}</div>
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-3 text-xs md:grid-cols-2">
                      <div>
                        <div className="font-semibold text-slate-300">Why it is sensitive</div>
                        <p className="mt-0.5 text-slate-400">{finding.explanation}</p>
                      </div>
                      <div>
                        <div className="font-semibold text-slate-300">Potential business impact</div>
                        <p className="mt-0.5 text-slate-400">{finding.potential_consequences}</p>
                      </div>
                    </div>

                    <div className="mt-3 rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-2.5 text-xs text-emerald-200">
                      <strong>Recommended Remediation:</strong> {finding.recommended_remediation}
                    </div>
                  </Card>
                ))
              )}
            </div>

            {/* Right Sidebar: Recommended Actions & Policy Matches */}
            <div className="space-y-4">
              <Card className="p-5">
                <div className="mb-3 flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-blue-400" />
                  <h3 className="text-sm font-semibold text-white">Recommended Actions</h3>
                </div>
                <ul className="space-y-2.5 text-xs text-slate-300">
                  {result.recommended_actions.map((act, i) => (
                    <li key={i} className="flex items-start gap-2 rounded-lg border border-slate-800 bg-[#080C17] p-2.5">
                      <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-blue-500/20 text-[10px] font-bold text-blue-300">
                        {i + 1}
                      </span>
                      <span>{act}</span>
                    </li>
                  ))}
                </ul>
              </Card>

              <Card className="p-5">
                <h3 className="mb-2 text-sm font-semibold text-white">Triggered Security Policies</h3>
                {result.matched_policies.length === 0 ? (
                  <p className="text-xs text-slate-400">No explicit organization policy triggered.</p>
                ) : (
                  <div className="space-y-2">
                    {result.matched_policies.map((pol) => (
                      <div
                        key={pol}
                        className="rounded-lg border border-orange-500/30 bg-orange-500/10 px-3 py-2 text-xs text-orange-200"
                      >
                        {pol}
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              {result.previous_incident_matches.length > 0 && (
                <Card className="p-5">
                  <h3 className="mb-2 text-sm font-semibold text-white">Similar Historical Incidents</h3>
                  <div className="space-y-2">
                    {result.previous_incident_matches.map((m) => (
                      <div key={m.id} className="rounded-lg border border-slate-800 bg-[#080C17] p-2.5 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[11px] text-blue-300">{m.id}</span>
                          <SeverityBadge severity={m.severity} />
                        </div>
                        <div className="mt-1 font-medium text-slate-200">{m.title}</div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          Status: {m.status} {m.is_synthetic ? "· Synthetic Demo" : "· Live"}
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
