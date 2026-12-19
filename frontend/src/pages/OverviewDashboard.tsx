import React from "react";
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  ArrowUpRight,
  Brain,
  CheckCircle2,
  Database,
  FileWarning,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, MemoryModeBanner, SeverityBadge, StatusBadge } from "@/components/ui/Primitives";
import { formatRelativeDate } from "@/lib/utils";
import type { DashboardAnalytics, Incident, MemoryOverview, NavPage, SystemStatus } from "@/types";

interface OverviewDashboardProps {
  analytics: DashboardAnalytics | null;
  incidents: Incident[];
  memoryOverview: MemoryOverview | null;
  status: SystemStatus | null;
  onNavigate: (page: NavPage) => void;
}

const SEVERITY_COLORS: Record<string, string> = {
  Critical: "#EF4444",
  High: "#F97316",
  Medium: "#EAB308",
  Low: "#3B82F6",
};

export function OverviewDashboard({
  analytics,
  incidents,
  memoryOverview,
  status,
  onNavigate,
}: OverviewDashboardProps) {
  const m = analytics?.metrics;

  const kpis = [
    {
      label: "Total Scans",
      value: m?.total_scans ?? 0,
      sub: "Content & prompt inspections",
      icon: ScanSearch,
      color: "text-blue-400",
    },
    {
      label: "Detected Incidents",
      value: m?.total_incidents ?? 0,
      sub: `${m?.synthetic_incidents ?? 0} synthetic · ${m?.live_incidents ?? 0} live`,
      icon: ShieldAlert,
      color: "text-slate-200",
    },
    {
      label: "Critical Alerts",
      value: m?.critical_incidents ?? 0,
      sub: "Immediate key / PII exposure",
      icon: AlertOctagon,
      color: "text-red-400",
    },
    {
      label: "High-Risk Alerts",
      value: m?.high_risk_incidents ?? 0,
      sub: "Financial / IP / Strategy",
      icon: AlertTriangle,
      color: "text-orange-400",
    },
    {
      label: "Resolved Incidents",
      value: m?.resolved_incidents ?? 0,
      sub: "Verified & learned in memory",
      icon: CheckCircle2,
      color: "text-emerald-400",
    },
    {
      label: "False Positives",
      value: m?.false_positives ?? 0,
      sub: "Calibrated via analyst feedback",
      icon: FileWarning,
      color: "text-slate-400",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-800/90 bg-gradient-to-r from-[#0D162B] via-[#0B1222] to-[#0E172D] p-6 lg:flex-row lg:items-center">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-500/30 bg-blue-500/10 px-3 py-1 text-xs font-medium text-blue-300">
            <Brain className="h-3.5 w-3.5" />
            Organizational Security Memory Active
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Security Posture &amp; Knowledge Leak Intelligence
          </h1>
          <p className="max-w-2xl text-sm text-slate-300">
            “Traditional security scanners detect what happened.{" "}
            <span className="font-semibold text-blue-300">
              Sentinel remembers what happened, understands why it happened, and learns how to prevent it from happening again.
            </span>
            ”
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => onNavigate("scan")}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_0_24px_rgba(59,130,246,0.35)] transition hover:bg-blue-500"
          >
            <ScanSearch className="h-4 w-4" />
            Scan Content Now
          </button>
          <button
            onClick={() => onNavigate("demo")}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/90 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:border-blue-500/50 hover:text-white"
          >
            Launch Live Demo
            <ArrowUpRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <MemoryModeBanner
        hindsightConnected={Boolean(status?.hindsight_connected)}
        groqConnected={Boolean(status?.groq_connected)}
        onNavigateSettings={() => onNavigate("settings")}
      />

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card key={kpi.label} className="p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-400">{kpi.label}</span>
                <Icon className={`h-4 w-4 ${kpi.color}`} />
              </div>
              <div className="mt-2 text-2xl font-bold tracking-tight text-white">{kpi.value}</div>
              <div className="mt-1 text-[11px] text-slate-500">{kpi.sub}</div>
            </Card>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Trends Over Time */}
        <Card className="p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">Scan &amp; Incident Trends Over Time</h2>
              <p className="text-xs text-slate-400">Daily leak detections vs total inspections</p>
            </div>
            <Activity className="h-4 w-4 text-blue-400" />
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analytics?.incident_trends || []}>
                <defs>
                  <linearGradient id="scansGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="critGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#EF4444" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#EF4444" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="date" stroke="#64748B" fontSize={11} />
                <YAxis stroke="#64748B" fontSize={11} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0D1322",
                    borderColor: "#1E293B",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Area type="monotone" dataKey="scans" name="Total Scans" stroke="#3B82F6" fill="url(#scansGrad)" strokeWidth={2} />
                <Area type="monotone" dataKey="incidents" name="Incidents" stroke="#F97316" fillOpacity={0} strokeWidth={2} />
                <Area type="monotone" dataKey="critical" name="Critical/High" stroke="#EF4444" fill="url(#critGrad)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Risk Distribution */}
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">Risk Severity Distribution</h2>
              <p className="text-xs text-slate-400">Breakdown across tracked incidents</p>
            </div>
            <ShieldAlert className="h-4 w-4 text-orange-400" />
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics?.risk_distribution || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="name" stroke="#64748B" fontSize={11} />
                <YAxis stroke="#64748B" fontSize={11} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0D1322",
                    borderColor: "#1E293B",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="count" name="Incidents" radius={[6, 6, 0, 0]}>
                  {(analytics?.risk_distribution || []).map((entry) => (
                    <Cell key={entry.name} fill={SEVERITY_COLORS[entry.name] || "#3B82F6"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Bottom Grid: Categories, Repeated Patterns, Memory Summary */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Top Exposed Categories */}
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-white">Most Exposed Information Categories</h2>
          <p className="mb-4 text-xs text-slate-400">Top sensitive data classes intercepted</p>
          <div className="space-y-3">
            {(analytics?.top_categories || []).map((cat) => {
              const max = Math.max(...(analytics?.top_categories || [{ count: 1 }]).map((c) => c.count), 1);
              const pct = Math.round((cat.count / max) * 100);
              return (
                <div key={cat.category} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="truncate pr-2 text-slate-200">{cat.category}</span>
                    <span className="font-mono font-semibold text-blue-300">{cat.count}</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div className="h-full rounded-full bg-blue-500" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        {/* Repeated Leakage Patterns */}
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-white">Repeated Leakage Patterns</h2>
          <p className="mb-4 text-xs text-slate-400">Recurring organizational risk vectors</p>
          <div className="space-y-3">
            {(analytics?.repeated_patterns || []).map((pat) => (
              <div
                key={pat.pattern}
                className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#0A0F1C] p-3"
              >
                <div className="min-w-0 pr-2">
                  <div className="truncate text-xs font-semibold text-slate-200">{pat.pattern}</div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    Channel: {pat.dominant_source.replace("_", " ")} · {pat.resolved_count}/{pat.occurrences} resolved
                  </div>
                </div>
                <SeverityBadge severity={pat.highest_severity} />
              </div>
            ))}
          </div>
        </Card>

        {/* Hindsight Memory Intelligence Summary */}
        <Card className="flex flex-col justify-between p-5">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">Memory Intelligence Summary</h2>
              <Database className="h-4 w-4 text-blue-400" />
            </div>
            <p className="mb-4 text-xs text-slate-400">
              {memoryOverview?.hindsight_connected
                ? "Live Hindsight organizational memory metrics"
                : "Demo audit-log memory metrics (Hindsight offline)"}
            </p>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-slate-800 bg-[#0A0F1C] p-3">
                <div className="text-[11px] text-slate-400">Memories Retained</div>
                <div className="mt-1 text-xl font-bold text-white">
                  {memoryOverview?.total_memories_retained ?? m?.memories_retained ?? 0}
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#0A0F1C] p-3">
                <div className="text-[11px] text-slate-400">Memory Recalls</div>
                <div className="mt-1 text-xl font-bold text-blue-400">
                  {memoryOverview?.total_memory_recalls ?? m?.memory_recalls ?? 0}
                </div>
              </div>
            </div>

            <div className="mt-4 space-y-2">
              <div className="text-xs font-medium text-slate-300">Latest Learned Agent Insights</div>
              {(memoryOverview?.learned_preferences || []).slice(0, 2).map((pref, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2 rounded-lg border border-blue-500/20 bg-blue-500/5 p-2.5 text-xs text-slate-300"
                >
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-400" />
                  <span>{pref}</span>
                </div>
              ))}
            </div>
          </div>

          <button
            onClick={() => onNavigate("memory")}
            className="mt-4 w-full rounded-lg border border-slate-700 bg-slate-900 py-2 text-xs font-medium text-slate-200 transition hover:border-blue-500/40 hover:text-white"
          >
            Inspect Hindsight Memory Timeline →
          </button>
        </Card>
      </div>

      {/* Recent Incidents */}
      <Card className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white">Recent Knowledge Leak Incidents</h2>
            <p className="text-xs text-slate-400">
              Synthetic demonstration incidents are explicitly labeled; new scans appear as Live records.
            </p>
          </div>
          <button
            onClick={() => onNavigate("incidents")}
            className="text-xs font-medium text-blue-400 hover:text-blue-300"
          >
            View All Incidents →
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="pb-2.5 font-medium">Incident</th>
                <th className="pb-2.5 font-medium">Category</th>
                <th className="pb-2.5 font-medium">Channel</th>
                <th className="pb-2.5 font-medium">Severity</th>
                <th className="pb-2.5 font-medium">Status</th>
                <th className="pb-2.5 font-medium">Masked Evidence</th>
                <th className="pb-2.5 font-medium">Detected</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {incidents.slice(0, 6).map((inc) => (
                <tr key={inc.id} className="hover:bg-slate-800/30">
                  <td className="py-3 pr-3">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-slate-100">{inc.title}</span>
                      {inc.is_synthetic && (
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">
                          Synthetic
                        </span>
                      )}
                    </div>
                    <div className="font-mono text-[10px] text-slate-500">{inc.id}</div>
                  </td>
                  <td className="py-3 pr-3 text-slate-300">{inc.risk_category}</td>
                  <td className="py-3 pr-3 capitalize text-slate-400">{inc.source_type.replace("_", " ")}</td>
                  <td className="py-3 pr-3">
                    <SeverityBadge severity={inc.severity} />
                  </td>
                  <td className="py-3 pr-3">
                    <StatusBadge status={inc.status} />
                  </td>
                  <td className="py-3 pr-3 font-mono text-[11px] text-slate-300">{inc.masked_evidence}</td>
                  <td className="py-3 text-slate-400">{formatRelativeDate(inc.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
