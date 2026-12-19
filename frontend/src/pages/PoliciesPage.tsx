import React, { useState } from "react";
import { BookOpenCheck, Loader2, Plus, Trash2 } from "lucide-react";
import { Card, SeverityBadge } from "@/components/ui/Primitives";
import { api } from "@/services/api";
import type { Policy, Severity } from "@/types";

interface PoliciesPageProps {
  policies: Policy[];
  onDataChanged: () => void;
}

const CATEGORIES = [
  "API Keys & Access Tokens",
  "Personally Identifiable Information (PII)",
  "Passwords & Credentials",
  "Financial Information",
  "Customer Confidential Information",
  "Proprietary Business Information",
  "Internal Company Strategy",
  "Source Code & Intellectual Property",
  "Confidential Documents",
];

export function PoliciesPage({ policies, onDataChanged }: PoliciesPageProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [severityOverride, setSeverityOverride] = useState<Severity>("High");
  const [keywords, setKeywords] = useState("");
  const [busy, setBusy] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !description.trim()) return;
    setBusy(true);
    try {
      await api.createPolicy({
        name: name.trim(),
        description: description.trim(),
        category,
        severity_override: severityOverride,
        rule_keywords: keywords
          .split(",")
          .map((k) => k.trim())
          .filter(Boolean),
        enabled: true,
      });
      setName("");
      setDescription("");
      setKeywords("");
      onDataChanged();
    } finally {
      setBusy(false);
    }
  };

  const togglePolicy = async (policy: Policy) => {
    await api.updatePolicy(policy.id, { enabled: !policy.enabled });
    onDataChanged();
  };

  const deletePolicy = async (id: string) => {
    await api.deletePolicy(id);
    onDataChanged();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Policy Intelligence</h1>
        <p className="text-xs text-slate-400">
          Define enforceable company security guardrails that Sentinel applies during every scan.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Create Policy Form */}
        <Card className="p-5 lg:col-span-5">
          <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-white">
            <Plus className="h-4 w-4 text-blue-400" />
            Add Security Policy
          </div>
          <form onSubmit={handleCreate} className="space-y-3 text-xs">
            <div>
              <label className="mb-1 block text-slate-400">Policy Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Block Internal Board Decks in AI Prompts"
                className="w-full rounded-lg border border-slate-800 bg-[#070B14] px-3 py-2 text-slate-100 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-slate-400">Risk Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-800 bg-[#070B14] px-3 py-2 text-slate-100"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-slate-400">Minimum Severity</label>
              <select
                value={severityOverride}
                onChange={(e) => setSeverityOverride(e.target.value as Severity)}
                className="w-full rounded-lg border border-slate-800 bg-[#070B14] px-3 py-2 text-slate-100"
              >
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-slate-400">Rule Keywords (comma-separated)</label>
              <input
                type="text"
                value={keywords}
                onChange={(e) => setKeywords(e.target.value)}
                placeholder="e.g., board deck, investor update, series c"
                className="w-full rounded-lg border border-slate-800 bg-[#070B14] px-3 py-2 text-slate-100 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-slate-400">Policy Guidance / Description</label>
              <textarea
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what employees must never share and how Sentinel should advise them..."
                className="w-full rounded-lg border border-slate-800 bg-[#070B14] px-3 py-2 text-slate-100 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 py-2.5 text-xs font-semibold text-white hover:bg-blue-500"
            >
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
              Save Security Policy
            </button>
          </form>
        </Card>

        {/* Policy List */}
        <div className="space-y-3 lg:col-span-7">
          {policies.map((pol) => (
            <Card key={pol.id} className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <BookOpenCheck className="h-4 w-4 text-blue-400" />
                    <span className="text-sm font-semibold text-white">{pol.name}</span>
                    <SeverityBadge severity={pol.severity_override} />
                    {pol.is_synthetic && (
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">
                        Default Policy
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-300">{pol.description}</p>
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-[11px] text-slate-400">Category: {pol.category}</span>
                    {pol.rule_keywords.map((kw) => (
                      <span
                        key={kw}
                        className="rounded border border-slate-800 bg-[#070B14] px-2 py-0.5 font-mono text-[10px] text-blue-300"
                      >
                        {kw}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => togglePolicy(pol)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                      pol.enabled
                        ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-300"
                        : "border-slate-700 bg-slate-800 text-slate-400"
                    }`}
                  >
                    {pol.enabled ? "Enabled" : "Disabled"}
                  </button>
                  <button
                    onClick={() => deletePolicy(pol.id)}
                    className="rounded-lg border border-slate-800 bg-[#070B14] p-1.5 text-slate-400 hover:border-red-500/40 hover:text-red-400"
                    title="Delete policy"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
