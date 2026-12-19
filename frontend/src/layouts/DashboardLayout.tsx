import React, { useState } from "react";
import {
  Activity,
  AlertTriangle,
  Bell,
  BookOpenCheck,
  Brain,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  MessageSquareCode,
  PlayCircle,
  ScanSearch,
  Settings,
  Shield,
  Sparkles,
  UserCircle2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { NavPage, SystemStatus } from "@/types";

interface DashboardLayoutProps {
  activePage: NavPage;
  onNavigate: (page: NavPage) => void;
  status: SystemStatus | null;
  openIncidentsCount: number;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{ id: NavPage; label: string; icon: React.ComponentType<{ className?: string }>; badge?: string }> = [
  { id: "dashboard", label: "Overview Dashboard", icon: LayoutDashboard },
  { id: "scan", label: "Scan Content", icon: ScanSearch },
  { id: "incidents", label: "Incident Center", icon: AlertTriangle },
  { id: "memory", label: "Memory Intelligence", icon: Brain },
  { id: "assistant", label: "AI Security Assistant", icon: MessageSquareCode },
  { id: "policies", label: "Security Policies", icon: BookOpenCheck },
  { id: "demo", label: "Live Hackathon Demo", icon: PlayCircle, badge: "DEMO" },
  { id: "settings", label: "Settings", icon: Settings },
];

export function DashboardLayout({
  activePage,
  onNavigate,
  status,
  openIncidentsCount,
  children,
}: DashboardLayoutProps) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="flex min-h-screen bg-[#070B14] text-slate-100">
      {/* Sidebar */}
      <aside
        className={cn(
          "sticky top-0 flex h-screen flex-col border-r border-slate-800/80 bg-[#090E1A] transition-all duration-200",
          collapsed ? "w-[74px]" : "w-64"
        )}
      >
        {/* Logo */}
        <div className="flex h-16 items-center justify-between border-b border-slate-800/80 px-4">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 shadow-[0_0_20px_rgba(59,130,246,0.4)]">
              <Shield className="h-5 w-5 text-white" />
            </div>
            {!collapsed && (
              <div className="truncate">
                <div className="text-sm font-bold tracking-tight text-white">SENTINEL</div>
                <div className="text-[10px] font-medium uppercase tracking-widest text-blue-400">
                  Leak Detector AI
                </div>
              </div>
            )}
          </div>
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="rounded-md p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-2.5 py-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className={cn(
                  "group flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-all",
                  active
                    ? "border border-blue-500/30 bg-blue-500/15 text-blue-300 shadow-[0_0_16px_rgba(59,130,246,0.12)]"
                    : "border border-transparent text-slate-400 hover:bg-slate-800/60 hover:text-slate-100"
                )}
                title={collapsed ? item.label : undefined}
              >
                <div className="flex items-center gap-3 overflow-hidden">
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      active ? "text-blue-400" : "text-slate-400 group-hover:text-slate-200"
                    )}
                  />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </div>
                {!collapsed && item.badge && (
                  <span className="rounded bg-blue-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-blue-300">
                    {item.badge}
                  </span>
                )}
                {!collapsed && item.id === "incidents" && openIncidentsCount > 0 && (
                  <span className="rounded-full bg-red-500/20 px-2 py-0.5 text-[10px] font-semibold text-red-300">
                    {openIncidentsCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Hindsight Indicator */}
        {!collapsed && (
          <div className="border-t border-slate-800/80 p-3">
            <div className="rounded-lg border border-slate-800 bg-[#0D1322] p-3">
              <div className="flex items-center justify-between text-xs font-medium text-slate-300">
                <span className="flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-blue-400" />
                  Hindsight Engine
                </span>
                <span
                  className={cn(
                    "h-2 w-2 rounded-full",
                    status?.hindsight_connected ? "bg-emerald-400 shadow-[0_0_8px_#10B981]" : "bg-amber-400"
                  )}
                />
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                {status?.hindsight_connected
                  ? `Connected (${status.hindsight_bank_id})`
                  : "Demo Fallback Mode"}
              </p>
            </div>
          </div>
        )}
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-800/80 bg-[#070B14]/90 px-6 backdrop-blur-md">
          <div className="flex items-center gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-white">Enterprise SecOps Workspace</span>
                <span className="rounded-full border border-slate-700 bg-slate-800/80 px-2 py-0.5 text-[11px] text-slate-300">
                  {status?.database_engine || "SQLite"}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Invisible Knowledge Leak Detector · Powered by Hindsight &amp; Groq
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* System Status Pills */}
            <div className="hidden items-center gap-2 md:flex">
              <div
                className={cn(
                  "flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
                  status?.hindsight_connected
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                    : "border-amber-500/30 bg-amber-500/10 text-amber-300"
                )}
              >
                <Activity className="h-3.5 w-3.5" />
                {status?.hindsight_connected ? "Hindsight Live" : "Hindsight Demo Mode"}
              </div>
              <div
                className={cn(
                  "flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
                  status?.groq_connected
                    ? "border-blue-500/30 bg-blue-500/10 text-blue-300"
                    : "border-slate-700 bg-slate-800 text-slate-300"
                )}
              >
                <span>{status?.groq_connected ? `Groq: ${status.groq_model}` : "Deterministic Rules"}</span>
              </div>
            </div>

            <button
              onClick={() => onNavigate("demo")}
              className="hidden items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-500 sm:flex"
            >
              <PlayCircle className="h-3.5 w-3.5" />
              Live Demo
            </button>

            <button
              onClick={() => onNavigate("incidents")}
              className="relative rounded-lg border border-slate-800 bg-[#0D1322] p-2 text-slate-300 transition hover:border-slate-700 hover:text-white"
              title="Open Incidents"
            >
              <Bell className="h-4 w-4" />
              {openIncidentsCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white">
                  {openIncidentsCount}
                </span>
              )}
            </button>

            <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-[#0D1322] px-2.5 py-1.5">
              <UserCircle2 className="h-4 w-4 text-blue-400" />
              <span className="hidden text-xs font-medium text-slate-200 sm:inline">SecOps Lead</span>
            </div>
          </div>
        </header>

        {/* Page Container */}
        <main className="mx-auto w-full max-w-7xl flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
