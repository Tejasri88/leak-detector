import React, { useState } from "react";
import {
  ArrowRight,
  Brain,
  CheckCircle2,
  Clock,
  Database,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
} from "lucide-react";
import { Card } from "@/components/ui/Primitives";
import { cn, formatRelativeDate } from "@/lib/utils";
import { api } from "@/services/api";
import type { MemoryOverview, ScanResponse } from "@/types";

interface MemoryIntelligencePageProps {
  overview: MemoryOverview | null;
  onDataChanged: () => void;
}

export function MemoryIntelligencePage({ overview, onDataChanged }: MemoryIntelligencePageProps) {
  const [recallQuery, setRecallQuery] = useState("AWS access key exposure remediation");
  const [recallResults, setRecallResults] = useState<Array<{ memory_id: string; text: string; memory_type: string; source: string }>>([]);
  const [reflectionText, setReflectionText] = useState<string | null>(null);
  const [recallBusy, setRecallBusy] = useState(false);

  // Interactive 3-step Test Memory workflow
  const [step1Res, setStep1Res] = useState<ScanResponse | null>(null);
  const [step2Done, setStep2Done] = useState(false);
  const [step3Res, setStep3Res] = useState<ScanResponse | null>(null);
  const [testBusy, setTestBusy] = useState<string | null>(null);
  const [testError, setTestError] = useState<string | null>(null);

  const runDirectRecall = async () => {
    if (!recallQuery.trim()) return;
    setRecallBusy(true);
    try {
      const res = await api.queryMemoryRecall(recallQuery);
      setRecallResults(res.results as typeof recallResults);
      setReflectionText(res.reflection || null);
      onDataChanged();
    } finally {
      setRecallBusy(false);
    }
  };

  const runStep1FirstScan = async () => {
    setTestError(null);
    setTestBusy("step1");
    setStep2Done(false);
    setStep3Res(null);
    try {
      const res = await api.scanText({
        title: "Test Memory Demo - First AWS Key Exposure",
        source_type: "ai_prompt",
        content: "Our team accidentally shared an AWS access key in an external AI prompt.",
        use_memory: true,
        retain_memory: true,
        save_incident: true,
      });
      setStep1Res(res);
      onDataChanged();
    } catch (err) {
      setTestError(err instanceof Error ? err.message : "Step 1 failed.");
    } finally {
      setTestBusy(null);
    }
  };

  const runStep2Feedback = async () => {
    if (!step1Res?.incident_id) return;
    setTestError(null);
    setTestBusy("step2");
    try {
      await api.submitFeedback(step1Res.incident_id, {
        feedback_type: "resolved",
        notes: "True positive confirmed. Rotated the exposed AWS credential and reviewed CloudTrail access logs.",
      });
      setStep2Done(true);
      onDataChanged();
    } catch (err) {
      setTestError(err instanceof Error ? err.message : "Step 2 failed.");
    } finally {
      setTestBusy(null);
    }
  };

  const runStep3SecondScan = async () => {
    setTestError(null);
    setTestBusy("step3");
    try {
      const res = await api.scanText({
        title: "Test Memory Demo - Subsequent AWS Key Exposure",
        source_type: "ai_prompt",
        content:
          "Engineer pasted AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE into a public LLM chat while debugging S3 permissions.",
        use_memory: true,
        retain_memory: true,
        save_incident: true,
      });
      setStep3Res(res);
      onDataChanged();
    } catch (err) {
      setTestError(err instanceof Error ? err.message : "Step 3 failed.");
    } finally {
      setTestBusy(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">Hindsight Memory Intelligence</h1>
          <p className="text-xs text-slate-400">
            Inspect retained organizational memories, feedback-driven learning, and live Hindsight recall behavior.
          </p>
        </div>

        <span
          className={cn(
            "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold",
            overview?.hindsight_connected
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : "border-amber-500/30 bg-amber-500/10 text-amber-300"
          )}
        >
          <Database className="h-3.5 w-3.5" />
          {overview?.hindsight_connected
            ? `Live Hindsight Connected (Bank: ${overview.bank_id})`
            : `Demo Fallback Mode (Bank: ${overview?.bank_id || "sentinel-org-security"})`}
        </span>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <div className="text-xs text-slate-400">Total Memories Retained</div>
          <div className="mt-1 text-3xl font-bold text-white">{overview?.total_memories_retained ?? 0}</div>
          <div className="mt-1 text-[11px] text-slate-500">Privacy-safe incident &amp; feedback summaries</div>
        </Card>
        <Card className="p-5">
          <div className="text-xs text-slate-400">Total Memory Recalls</div>
          <div className="mt-1 text-3xl font-bold text-blue-400">{overview?.total_memory_recalls ?? 0}</div>
          <div className="mt-1 text-[11px] text-slate-500">Pre-assessment memory lookups executed</div>
        </Card>
        <Card className="p-5">
          <div className="text-xs text-slate-400">Feedback-Driven Improvements</div>
          <div className="mt-1 text-3xl font-bold text-emerald-400">{overview?.feedback_improvements_count ?? 0}</div>
          <div className="mt-1 text-[11px] text-slate-500">Resolutions &amp; false-positive calibrations</div>
        </Card>
      </div>

      {/* Interactive "Test Memory" 3-Step Demonstration */}
      <Card className="border-blue-500/30 bg-gradient-to-br from-[#0E1832] to-[#090F1E] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Sparkles className="h-4 w-4 text-blue-400" />
              Interactive “Test Memory” Demonstration
            </div>
            <p className="mt-1 text-xs text-slate-300">
              Prove persistent learning in 3 clicks: First Scan → Analyst Resolution Feedback → Second Similar Scan with Recalled Context.
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Step 1 */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#070B14]/80 p-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-blue-400">Step 1 · First Scan</div>
              <p className="mt-1.5 rounded-lg border border-slate-800 bg-[#0D1322] p-2.5 font-mono text-[11px] text-slate-300">
                “Our team accidentally shared an AWS access key in an external AI prompt.”
              </p>
              {step1Res && (
                <div className="mt-3 space-y-1 text-xs">
                  <div className="text-emerald-300">
                    Incident Created: <span className="font-mono">{step1Res.incident_id}</span> ({step1Res.overall_severity})
                  </div>
                  <div className="text-slate-400">
                    Retained Memory: <span className="font-mono">{step1Res.memory_activity.retained_memory_id || "saved"}</span>
                  </div>
                </div>
              )}
            </div>
            <button
              onClick={runStep1FirstScan}
              disabled={testBusy !== null}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
            >
              {testBusy === "step1" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ArrowRight className="h-3.5 w-3.5" />}
              Run First Scan
            </button>
          </div>

          {/* Step 2 */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#070B14]/80 p-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-emerald-400">Step 2 · User Feedback</div>
              <p className="mt-1.5 text-xs text-slate-300">
                Mark the incident as <strong>True Positive &amp; Resolved</strong> (rotated exposed credential &amp; reviewed access logs) and retain to Hindsight.
              </p>
              {step2Done && (
                <div className="mt-3 flex items-center gap-1.5 text-xs text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  Resolution feedback retained to memory!
                </div>
              )}
            </div>
            <button
              onClick={runStep2Feedback}
              disabled={!step1Res?.incident_id || testBusy !== null}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-40"
            >
              {testBusy === "step2" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
              Mark True Positive &amp; Resolved
            </button>
          </div>

          {/* Step 3 */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#070B14]/80 p-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-purple-400">Step 3 · Second Similar Scan</div>
              <p className="mt-1.5 text-xs text-slate-300">
                Submit another AWS key leak. Sentinel recalls the resolved incident and tailors its assessment &amp; remediation.
              </p>
              {step3Res && (
                <div className="mt-3 space-y-1.5 text-xs">
                  <div className="font-semibold text-blue-300">
                    Recalled {step3Res.memory_activity.recalled_count} Memory Item(s)
                  </div>
                  <p className="rounded border border-blue-500/20 bg-blue-500/10 p-2 text-[11px] text-slate-200">
                    {step3Res.memory_activity.memory_influence_summary}
                  </p>
                </div>
              )}
            </div>
            <button
              onClick={runStep3SecondScan}
              disabled={!step2Done || testBusy !== null}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-40"
            >
              {testBusy === "step3" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
              Run Second Similar Scan
            </button>
          </div>
        </div>

        {testError && (
          <div className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
            {testError}
          </div>
        )}

        {step3Res && (
          <div className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 text-xs">
            <div className="font-semibold text-emerald-300">How Recalled Memory Changed the Second Scan Recommendation:</div>
            <p className="mt-1 text-slate-200">{step3Res.summary}</p>
            {step3Res.memory_activity.recalled_memories.length > 0 && (
              <div className="mt-2 space-y-1">
                {step3Res.memory_activity.recalled_memories.slice(0, 2).map((m) => (
                  <div key={m.memory_id} className="rounded bg-[#070B14] px-2.5 py-1.5 font-mono text-[11px] text-blue-200">
                    [{m.source}] {m.text}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Card>

      {/* Learned Preferences & Direct Recall Explorer */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-white">Query Hindsight Recall &amp; Reflect</h2>
          <p className="mb-3 text-xs text-slate-400">Directly inspect what Sentinel recalls for any security topic.</p>
          <div className="flex gap-2">
            <input
              type="text"
              value={recallQuery}
              onChange={(e) => setRecallQuery(e.target.value)}
              className="flex-1 rounded-lg border border-slate-800 bg-[#070B14] px-3 py-2 text-xs text-slate-100 focus:border-blue-500 focus:outline-none"
              placeholder="Search organizational security memory..."
            />
            <button
              onClick={runDirectRecall}
              disabled={recallBusy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-500"
            >
              {recallBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
              Recall
            </button>
          </div>
          {reflectionText && (
            <div className="mt-3 rounded-lg border border-purple-500/30 bg-purple-500/10 p-3 text-xs text-purple-100">
              <strong>Hindsight Reflection:</strong> {reflectionText}
            </div>
          )}
          <div className="mt-3 space-y-2">
            {recallResults.map((r) => (
              <div key={r.memory_id} className="rounded-lg border border-slate-800 bg-[#070B14] p-3 text-xs">
                <div className="font-mono text-[10px] text-blue-300">
                  {r.memory_id} · {r.memory_type} · {r.source}
                </div>
                <p className="mt-1 text-slate-200">{r.text}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold text-white">Learned Security Preferences &amp; Patterns</h2>
          <p className="mb-3 text-xs text-slate-400">Organizational insights distilled from prior scans and feedback</p>
          <div className="space-y-2.5">
            {(overview?.learned_preferences || []).map((pref, i) => (
              <div key={i} className="flex items-start gap-2 rounded-lg border border-slate-800 bg-[#070B14] p-3 text-xs text-slate-200">
                <Brain className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" />
                <span>{pref}</span>
              </div>
            ))}
          </div>
          <div className="mt-4">
            <div className="mb-2 text-xs font-semibold text-slate-300">Historical Incident Breakdown</div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {(overview?.historical_patterns || []).map((hp) => (
                <div key={hp.category} className="rounded-lg border border-slate-800 bg-[#070B14] p-2.5 text-xs">
                  <div className="truncate font-medium text-slate-200">{hp.category}</div>
                  <div className="mt-1 text-[11px] text-slate-400">
                    Total: {hp.count} · Resolved: {hp.resolved} · FP: {hp.false_positives}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>

      {/* Memory Timeline */}
      <Card className="p-5">
        <div className="mb-4 flex items-center gap-2">
          <Clock className="h-4 w-4 text-blue-400" />
          <h2 className="text-sm font-semibold text-white">Organizational Memory Timeline</h2>
        </div>
        <div className="space-y-3">
          {(overview?.timeline || []).map((item) => (
            <div key={item.id} className="rounded-xl border border-slate-800 bg-[#080C17] p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] text-blue-300">{item.id}</span>
                  <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-slate-300">
                    {item.memory_type}
                  </span>
                  <span
                    className={cn(
                      "rounded px-2 py-0.5 text-[10px] font-medium",
                      item.source === "hindsight"
                        ? "bg-emerald-500/15 text-emerald-300"
                        : "bg-amber-500/15 text-amber-300"
                    )}
                  >
                    {item.source === "hindsight" ? "Hindsight Live" : "Demo Local"}
                  </span>
                  {item.related_incident_id && (
                    <span className="font-mono text-[10px] text-slate-400">Incident: {item.related_incident_id}</span>
                  )}
                </div>
                <span className="text-[11px] text-slate-500">{formatRelativeDate(item.retained_at)}</span>
              </div>
              <p className="mt-2 text-slate-200">{item.description}</p>
              {item.influence_description && (
                <p className="mt-1.5 text-[11px] text-blue-300/90">
                  <strong>Future Analysis Influence:</strong> {item.influence_description}
                </p>
              )}
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
