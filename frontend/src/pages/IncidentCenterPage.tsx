import React, { useEffect, useState } from "react";
import {
  AlertOctagon,
  Brain,
  CheckCircle2,
  Filter,
  Loader2,
  MessageSquarePlus,
  ShieldAlert,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { Card, SeverityBadge, StatusBadge } from "@/components/ui/Primitives";
import { cn, formatRelativeDate } from "@/lib/utils";
import { api } from "@/services/api";
import type { FeedbackType, Incident } from "@/types";

interface IncidentCenterPageProps {
  incidents: Incident[];
  onDataChanged: () => void;
}

export function IncidentCenterPage({ incidents, onDataChanged }: IncidentCenterPageProps) {
  const [severityFilter, setSeverityFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showSynthetic, setShowSynthetic] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(incidents[0]?.id ?? null);
  const [similarIncidents, setSimilarIncidents] = useState<Incident[]>([]);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const filtered = incidents.filter((inc) => {
    if (!showSynthetic && inc.is_synthetic) return false;
    if (severityFilter !== "all" && inc.severity !== severityFilter) return false;
    if (statusFilter !== "all" && inc.status !== statusFilter) return false;
    return true;
  });

  const selected = filtered.find((i) => i.id === selectedId) || filtered[0] || null;

  useEffect(() => {
    if (!selected) {
      setSimilarIncidents([]);
      return;
    }
    api
      .getSimilarIncidents(selected.id)
      .then(setSimilarIncidents)
      .catch(() => setSimilarIncidents([]));
  }, [selected?.id]);

  const handleFeedback = async (feedbackType: FeedbackType) => {
    if (!selected) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      await api.submitFeedback(selected.id, {
        feedback_type: feedbackType,
        notes: notes.trim() || `Analyst marked incident as ${feedbackType.replace("_", " ")}.`,
      });
      setNotes("");
      setStatusMsg(`Saved '${feedbackType.replace("_", " ")}' feedback and updated memory.`);
      onDataChanged();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Feedback update failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">Incident Center</h1>
          <p className="text-xs text-slate-400">
            Review masked leak evidence, trace Hindsight memories, and submit analyst triage feedback to train Sentinel.
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <div className="flex items-center gap-1.5 text-slate-400">
            <Filter className="h-3.5 w-3.5" />
            Filters:
          </div>
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="rounded-lg border border-slate-800 bg-[#0D1322] px-2.5 py-1.5 text-slate-200"
          >
            <option value="all">All Severities</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-800 bg-[#0D1322] px-2.5 py-1.5 text-slate-200"
          >
            <option value="all">All Statuses</option>
            <option value="open">Open</option>
            <option value="escalated">Escalated</option>
            <option value="resolved">Resolved</option>
            <option value="false_positive">False Positive</option>
          </select>
          <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0D1322] px-2.5 py-1.5 text-slate-300">
            <input
              type="checkbox"
              checked={showSynthetic}
              onChange={(e) => setShowSynthetic(e.target.checked)}
              className="rounded border-slate-700"
            />
            Show Synthetic Demo
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left List */}
        <Card className="divide-y divide-slate-800/80 overflow-hidden lg:col-span-5">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              No incidents match your current filters.
            </div>
          ) : (
            <div className="max-h-[760px] divide-y divide-slate-800/80 overflow-y-auto">
              {filtered.map((inc) => {
                const active = selected?.id === inc.id;
                return (
                  <button
                    key={inc.id}
                    onClick={() => {
                      setSelectedId(inc.id);
                      setStatusMsg(null);
                    }}
                    className={cn(
                      "w-full p-4 text-left transition",
                      active ? "bg-blue-500/10" : "hover:bg-slate-800/40"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-blue-300">{inc.id}</span>
                      <div className="flex items-center gap-1.5">
                        {inc.is_synthetic && (
                          <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">
                            Synthetic
                          </span>
                        )}
                        <SeverityBadge severity={inc.severity} />
                      </div>
                    </div>
                    <div className="mt-1.5 font-medium text-sm text-slate-100">{inc.title}</div>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
                      <span>{inc.risk_category}</span>
                      <StatusBadge status={inc.status} />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </Card>

        {/* Right Detail Inspector */}
        <div className="space-y-4 lg:col-span-7">
          {!selected ? (
            <Card className="p-10 text-center text-sm text-slate-400">
              Select an incident to inspect details, masked evidence, and Hindsight memory lineage.
            </Card>
          ) : (
            <>
              <Card className="p-6">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-blue-300">{selected.id}</span>
                      <SeverityBadge severity={selected.severity} />
                      <StatusBadge status={selected.status} />
                      {selected.is_synthetic && (
                        <span className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300">
                          Synthetic Demo Data
                        </span>
                      )}
                    </div>
                    <h2 className="mt-2 text-lg font-semibold text-white">{selected.title}</h2>
                    <p className="mt-1 text-xs text-slate-400">
                      Category: {selected.risk_category} · Channel: {selected.source_type.replace("_", " ")} ·{" "}
                      {formatRelativeDate(selected.created_at)}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-800 bg-[#080C17] px-4 py-2 text-right">
                    <div className="text-[11px] text-slate-400">Risk Score</div>
                    <div className="text-2xl font-bold text-white">{selected.risk_score}</div>
                  </div>
                </div>

                <div className="mt-4 space-y-4">
                  <div>
                    <div className="text-xs font-semibold text-slate-300">Description</div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-300">{selected.description}</p>
                  </div>

                  <div className="rounded-lg border border-slate-800 bg-[#070B14] p-3">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Masked Evidence (Raw Secrets Redacted)
                    </div>
                    <div className="mt-1 font-mono text-xs text-amber-300">{selected.masked_evidence}</div>
                  </div>

                  <div>
                    <div className="text-xs font-semibold text-slate-300">AI Remediation Recommendations</div>
                    <ul className="mt-2 space-y-1.5 text-xs text-slate-300">
                      {selected.ai_recommendations.map((rec, idx) => (
                        <li key={idx} className="flex items-start gap-2 rounded-lg border border-slate-800/80 bg-[#080C17] p-2.5">
                          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-400" />
                          <span>{rec}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </Card>

              {/* Feedback & Hindsight Learning */}
              <Card className="p-5">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <MessageSquarePlus className="h-4 w-4 text-blue-400" />
                  Analyst Triage &amp; Persistent Memory Feedback
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  Your resolution notes and classification feedback are retained in organizational memory to improve future scans.
                </p>

                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional resolution or triage notes (e.g., Rotated AWS key in IAM and reviewed CloudTrail logs)..."
                  className="mt-3 w-full rounded-lg border border-slate-800 bg-[#070B14] p-2.5 text-xs text-slate-100 placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                />

                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    disabled={busy}
                    onClick={() => handleFeedback("resolved")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/25"
                  >
                    {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                    Mark Resolved
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => handleFeedback("escalated")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/15 px-3 py-1.5 text-xs font-medium text-red-300 hover:bg-red-500/25"
                  >
                    <AlertOctagon className="h-3.5 w-3.5" />
                    Escalate
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => handleFeedback("true_positive")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/30 bg-blue-500/15 px-3 py-1.5 text-xs font-medium text-blue-300 hover:bg-blue-500/25"
                  >
                    <ThumbsUp className="h-3.5 w-3.5" />
                    True Positive
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => handleFeedback("false_positive")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-700"
                  >
                    <ThumbsDown className="h-3.5 w-3.5" />
                    False Positive
                  </button>
                </div>

                {statusMsg && (
                  <div className="mt-3 rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-2 text-xs text-blue-200">
                    {statusMsg}
                  </div>
                )}

                {selected.feedback_history.length > 0 && (
                  <div className="mt-4 border-t border-slate-800 pt-3">
                    <div className="text-xs font-semibold text-slate-300">Feedback History</div>
                    <div className="mt-2 space-y-2">
                      {selected.feedback_history.map((fb) => (
                        <div key={fb.id} className="rounded-lg border border-slate-800 bg-[#070B14] p-2.5 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold capitalize text-blue-300">
                              {fb.feedback_type.replace("_", " ")}
                            </span>
                            <span className="text-[11px] text-slate-500">
                              {fb.retained_to_hindsight ? "Live Hindsight" : "Local Audit"} · {formatRelativeDate(fb.created_at)}
                            </span>
                          </div>
                          {fb.notes && <p className="mt-1 text-slate-300">{fb.notes}</p>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </Card>

              {/* Hindsight Memories & Similar Incidents */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <Card className="p-4">
                  <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-white">
                    <Brain className="h-4 w-4 text-blue-400" />
                    Hindsight Memories Influencing Incident
                  </div>
                  {selected.hindsight_memories_used.length === 0 ? (
                    <p className="text-xs text-slate-400">No recalled memories attached to this incident.</p>
                  ) : (
                    <div className="space-y-2">
                      {selected.hindsight_memories_used.map((m) => (
                        <div key={m.memory_id} className="rounded-lg border border-blue-500/20 bg-blue-500/5 p-2.5 text-xs">
                          <div className="font-mono text-[10px] text-blue-300">
                            {m.memory_id} · {m.source}
                          </div>
                          <p className="mt-1 text-slate-200">{m.text}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>

                <Card className="p-4">
                  <div className="mb-2 text-xs font-semibold text-white">Similar Historical Incidents</div>
                  {similarIncidents.length === 0 ? (
                    <p className="text-xs text-slate-400">No similar incidents in this category.</p>
                  ) : (
                    <div className="space-y-2">
                      {similarIncidents.map((sim) => (
                        <button
                          key={sim.id}
                          onClick={() => setSelectedId(sim.id)}
                          className="w-full rounded-lg border border-slate-800 bg-[#070B14] p-2.5 text-left text-xs hover:border-blue-500/40"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-[10px] text-blue-300">{sim.id}</span>
                            <StatusBadge status={sim.status} />
                          </div>
                          <div className="mt-1 font-medium text-slate-200">{sim.title}</div>
                        </button>
                      ))}
                    </div>
                  )}
                </Card>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
