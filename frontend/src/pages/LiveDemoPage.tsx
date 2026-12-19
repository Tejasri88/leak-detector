import React, { useState } from "react";
import {
  Activity,
  ArrowRight,
  Brain,
  CheckCircle2,
  GitCompare,
  Info,
  Loader2,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { Card, SeverityBadge } from "@/components/ui/Primitives";
import { cn } from "@/lib/utils";
import { api } from "@/services/api";
import type { DashboardAnalytics, LiveDemoComparison, NavPage, ScanResponse, SystemStatus } from "@/types";

interface LiveDemoPageProps {
  analytics: DashboardAnalytics | null;
  status: SystemStatus | null;
  onDataChanged: () => void;
  onNavigate: (page: NavPage) => void;
}

const DEMO_PROMPT_1 =
  "Hey AI assistant, please fix this deployment script. Our team accidentally shared an AWS access key in an external AI prompt: AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE";

const DEMO_PROMPT_2 =
  "Debug S3 bucket permissions using key AKIAIOSFODNN7EXAMPLE in this public AI prompt.";

export function LiveDemoPage({ analytics, status, onDataChanged, onNavigate }: LiveDemoPageProps) {
  const [stepIndex, setStepIndex] = useState(1);
  const [firstScan, setFirstScan] = useState<ScanResponse | null>(null);
  const [feedbackSaved, setFeedbackSaved] = useState(false);
  const [comparison, setComparison] = useState<LiveDemoComparison | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [activityLog, setActivityLog] = useState<
    Array<{ label: string; detail: string; kind: "recall" | "retain" | "feedback" | "improve" }>
  >([]);

  const pushLog = (label: string, detail: string, kind: "recall" | "retain" | "feedback" | "improve") => {
    setActivityLog((prev) => [{ label, detail, kind }, ...prev]);
  };

  const runFirstExposureScan = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await api.scanText({
        title: "Live Demo Incident #1: AWS Access Key in AI Prompt",
        source_type: "ai_prompt",
        content: DEMO_PROMPT_1,
        use_memory: true,
        retain_memory: true,
        save_incident: true,
      });
      setFirstScan(res);
      setStepIndex(5);
      pushLog(
        "Memory Recalled",
        `Checked organizational memory (${res.memory_activity.recalled_count} matching item(s) found).`,
        "recall"
      );
      if (res.memory_activity.retained_memory_id) {
        pushLog(
          "Memory Retained",
          `Saved privacy-safe summary ${res.memory_activity.retained_memory_id} for incident ${res.incident_id}.`,
          "retain"
        );
      }
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to run first scan.");
    } finally {
      setBusy(false);
    }
  };

  const resolveAndSaveFeedback = async () => {
    if (!firstScan?.incident_id) return;
    setBusy(true);
    setError(null);
    try {
      await api.submitFeedback(firstScan.incident_id, {
        feedback_type: "resolved",
        notes:
          "Confirmed true positive credential exposure. Rotated exposed AWS IAM key and reviewed CloudTrail access logs.",
      });
      setFeedbackSaved(true);
      setStepIndex(7);
      pushLog(
        "Feedback Learned",
        `Incident ${firstScan.incident_id} marked Resolved; rotation & CloudTrail review playbook retained to memory.`,
        "feedback"
      );
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save feedback.");
    } finally {
      setBusy(false);
    }
  };

  const runSecondScanComparison = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await api.runDemoComparison({
        title: "Live Demo Incident #2: Repeat AWS Key Prompt",
        source_type: "ai_prompt",
        content: DEMO_PROMPT_2,
      });
      setComparison(res);
      setStepIndex(10);
      pushLog(
        "Memory Recalled",
        `Second scan recalled ${res.with_memory.memory_activity.recalled_count} memory item(s) prior to classification.`,
        "recall"
      );
      pushLog(
        "Recommendation Improved",
        res.with_memory.memory_activity.memory_influence_summary,
        "improve"
      );
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to run comparison.");
    } finally {
      setBusy(false);
    }
  };

  const resetDemoSequence = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.resetDemoData();
      setFirstScan(null);
      setFeedbackSaved(false);
      setComparison(null);
      setActivityLog([]);
      setStepIndex(1);
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reset failed.");
    } finally {
      setBusy(false);
    }
  };

  const steps = [
    "1. Baseline dashboard posture",
    "2. Submit exposed AWS credential",
    "3. AI severity & masked evidence",
    "4. Pre-scan Hindsight recall",
    "5. Save new incident record",
    "6. Mark incident as resolved",
    "7. Retain analyst feedback",
    "8. Run second similar scan",
    "9. Inspect recalled memory",
    "10. Compare Memory vs Stateless",
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">Live Hackathon Demonstration Mode</h1>
          <p className="text-xs text-slate-400">
            Guided 10-step showcase comparing a stateless AI scanner against Sentinel’s persistent Hindsight memory.
          </p>
        </div>

        <button
          onClick={resetDemoSequence}
          disabled={busy}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:border-slate-500"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset Demo State
        </button>
      </div>

      {/* Mode Transparency Notice */}
      <div className="flex items-start gap-2.5 rounded-xl border border-blue-500/30 bg-blue-500/10 px-4 py-3 text-xs text-blue-200">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" />
        <div>
          {status?.hindsight_connected ? (
            <span>
              <strong>Live Hindsight Memory Active:</strong> All retain and recall calls below execute directly against your configured Hindsight instance ({status.hindsight_base_url}).
            </span>
          ) : (
            <span>
              <strong>Illustrative Demo Fallback Active:</strong> Live Hindsight credentials/server are not currently connected, so memory recall/retain uses our local audit-log demo path. The memory-disabled comparison uses an actual separate <code className="rounded bg-slate-900 px-1">use_memory=false</code> analysis path.
            </span>
          )}
        </div>
      </div>

      {/* Stepper Ribbon */}
      <Card className="p-4">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {steps.map((label, idx) => {
            const num = idx + 1;
            const completed = stepIndex >= num;
            return (
              <div
                key={label}
                className={cn(
                  "rounded-lg border px-2.5 py-2 text-[11px] font-medium transition",
                  completed
                    ? "border-blue-500/40 bg-blue-500/15 text-blue-200"
                    : "border-slate-800 bg-[#070B14] text-slate-500"
                )}
              >
                {label}
              </div>
            );
          })}
        </div>
      </Card>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-300">
          {error}
        </div>
      )}

      {/* Main Demo Controls + Memory Activity Panel */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          {/* Phase A: Dashboard Baseline + First Scan */}
          <Card className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-white">Phase 1 · Initial Credential Exposure &amp; Retention</h2>
                <p className="text-xs text-slate-400">
                  Current Posture: {analytics?.metrics.total_scans ?? 0} scans · {analytics?.metrics.total_incidents ?? 0} incidents ·{" "}
                  <button onClick={() => onNavigate("dashboard")} className="text-blue-400 underline">
                    View Dashboard
                  </button>
                </p>
              </div>
              <button
                onClick={runFirstExposureScan}
                disabled={busy}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
              >
                {busy && stepIndex < 5 ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                Run First Scan (AWS Key)
              </button>
            </div>

            <div className="mt-3 rounded-lg border border-slate-800 bg-[#070B14] p-3 font-mono text-[11px] text-slate-300">
              {DEMO_PROMPT_1}
            </div>

            {firstScan && (
              <div className="mt-4 space-y-3 rounded-xl border border-slate-800 bg-[#080C17] p-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <SeverityBadge severity={firstScan.overall_severity} />
                    <span className="font-mono text-blue-300">{firstScan.incident_id}</span>
                    <span className="text-slate-400">Score: {firstScan.overall_risk_score}/100</span>
                  </div>
                  <span className="font-mono text-[11px] text-slate-400">
                    Masked: {firstScan.findings[0]?.masked_evidence || "N/A"}
                  </span>
                </div>
                <p className="text-slate-200">{firstScan.summary}</p>
              </div>
            )}
          </Card>

          {/* Phase B: Resolve & Learn */}
          <Card className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-white">Phase 2 · Analyst Resolution &amp; Hindsight Learning</h2>
                <p className="text-xs text-slate-400">
                  Confirm true positive, mark resolved, and save the key-rotation + CloudTrail audit playbook into memory.
                </p>
              </div>
              <button
                onClick={resolveAndSaveFeedback}
                disabled={!firstScan?.incident_id || feedbackSaved || busy}
                className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-4 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-40"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {feedbackSaved ? "Feedback Saved to Memory" : "Resolve & Teach Sentinel"}
              </button>
            </div>
          </Card>

          {/* Phase C: Second Scan & Side-by-Side Comparison */}
          <Card className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Phase 3 · Repeat Exposure &amp; Memory-Enabled vs. Stateless Comparison
                </h2>
                <p className="text-xs text-slate-400">
                  Executes the identical second scan twice: once with recall disabled (<code className="text-slate-300">use_memory=false</code>) and once with Sentinel memory enabled.
                </p>
              </div>
              <button
                onClick={runSecondScanComparison}
                disabled={!feedbackSaved || busy}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-40"
              >
                {busy && stepIndex >= 7 ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <GitCompare className="h-3.5 w-3.5" />}
                Run Second Scan &amp; Compare
              </button>
            </div>

            <div className="mt-3 rounded-lg border border-slate-800 bg-[#070B14] p-3 font-mono text-[11px] text-slate-300">
              {DEMO_PROMPT_2}
            </div>

            {comparison && (
              <div className="mt-4 space-y-4">
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
                  <strong>Comparison Result:</strong> {comparison.comparison_summary}
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {/* Memory Disabled */}
                  <div className="rounded-xl border border-slate-800 bg-[#080C17] p-4 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-300">Stateless AI (Memory Disabled)</span>
                      <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] text-slate-400">
                        0 memories recalled
                      </span>
                    </div>
                    <p className="mt-2 text-slate-400">{comparison.without_memory.summary}</p>
                    <div className="mt-3 text-[11px] font-semibold text-slate-300">Recommendations:</div>
                    <ul className="mt-1 list-disc space-y-1 pl-4 text-[11px] text-slate-400">
                      {comparison.without_memory.recommended_actions.slice(0, 2).map((a, i) => (
                        <li key={i}>{a}</li>
                      ))}
                    </ul>
                  </div>

                  {/* Memory Enabled */}
                  <div className="rounded-xl border border-blue-500/40 bg-blue-500/10 p-4 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-blue-200">Sentinel (Hindsight Memory Enabled)</span>
                      <span className="rounded bg-blue-500/20 px-2 py-0.5 text-[10px] font-semibold text-blue-300">
                        {comparison.with_memory.memory_activity.recalled_count} memory item(s) recalled
                      </span>
                    </div>
                    <p className="mt-2 text-slate-100">{comparison.with_memory.summary}</p>
                    <div className="mt-3 text-[11px] font-semibold text-blue-300">Memory-Informed Recommendations:</div>
                    <ul className="mt-1 list-disc space-y-1 pl-4 text-[11px] text-blue-100">
                      {comparison.with_memory.recommended_actions.slice(0, 2).map((a, i) => (
                        <li key={i}>{a}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </Card>
        </div>

        {/* Visible Memory Activity Panel */}
        <Card className="flex flex-col p-5 lg:col-span-4">
          <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
            <Brain className="h-4 w-4 text-blue-400" />
            <h2 className="text-sm font-semibold text-white">Live Memory Activity Panel</h2>
          </div>
          <p className="mt-2 text-xs text-slate-400">
            Real-time trace of memories recalled, retained, and learned during this demonstration.
          </p>

          <div className="mt-4 flex-1 space-y-3 overflow-y-auto">
            {activityLog.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-500">
                Click <strong>Run First Scan</strong> to start tracing Hindsight memory operations.
              </div>
            ) : (
              activityLog.map((item, idx) => (
                <div
                  key={idx}
                  className={cn(
                    "rounded-xl border p-3 text-xs",
                    item.kind === "improve"
                      ? "border-emerald-500/30 bg-emerald-500/10"
                      : item.kind === "feedback"
                      ? "border-purple-500/30 bg-purple-500/10"
                      : item.kind === "recall"
                      ? "border-blue-500/30 bg-blue-500/10"
                      : "border-slate-800 bg-[#080C17]"
                  )}
                >
                  <div className="flex items-center gap-1.5 font-semibold text-white">
                    {item.kind === "improve" ? (
                      <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                    ) : item.kind === "recall" ? (
                      <Activity className="h-3.5 w-3.5 text-blue-400" />
                    ) : (
                      <ShieldAlert className="h-3.5 w-3.5 text-purple-400" />
                    )}
                    {item.label}
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-300">{item.detail}</p>
                </div>
              ))
            )}
          </div>

          <button
            onClick={() => onNavigate("memory")}
            className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 py-2 text-xs font-medium text-slate-200 hover:border-blue-500/40"
          >
            Open Full Memory Intelligence
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </Card>
      </div>
    </div>
  );
}
