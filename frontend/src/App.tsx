import { useCallback, useEffect, useState } from "react";
import { DashboardLayout } from "@/layouts/DashboardLayout";
import { AssistantPage } from "@/pages/AssistantPage";
import { IncidentCenterPage } from "@/pages/IncidentCenterPage";
import { LiveDemoPage } from "@/pages/LiveDemoPage";
import { MemoryIntelligencePage } from "@/pages/MemoryIntelligencePage";
import { OverviewDashboard } from "@/pages/OverviewDashboard";
import { PoliciesPage } from "@/pages/PoliciesPage";
import { ScanContentPage } from "@/pages/ScanContentPage";
import { SettingsPage } from "@/pages/SettingsPage";
import { api } from "@/services/api";
import type {
  DashboardAnalytics,
  Incident,
  MemoryOverview,
  NavPage,
  Policy,
  SystemStatus,
} from "@/types";

export default function App() {
  const [activePage, setActivePage] = useState<NavPage>("dashboard");
  const [status, setStatus] = useState<SystemStatus | null>(null);
  const [analytics, setAnalytics] = useState<DashboardAnalytics | null>(null);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [policies, setPolicies] = useState<Policy[]>([]);
  const [memoryOverview, setMemoryOverview] = useState<MemoryOverview | null>(null);
  const [backendError, setBackendError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [st, an, inc, pol, mem] = await Promise.all([
        api.getStatus(),
        api.getAnalytics(),
        api.getIncidents(),
        api.getPolicies(),
        api.getMemoryOverview(),
      ]);
      setStatus(st);
      setAnalytics(an);
      setIncidents(inc);
      setPolicies(pol);
      setMemoryOverview(mem);
      setBackendError(null);
    } catch (err) {
      setBackendError(
        err instanceof Error
          ? `Backend API unreachable: ${err.message}`
          : "Backend API unreachable. Start FastAPI on port 8000."
      );
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openIncidentsCount = incidents.filter((i) => i.status === "open" || i.status === "escalated").length;

  return (
    <DashboardLayout
      activePage={activePage}
      onNavigate={setActivePage}
      status={status}
      openIncidentsCount={openIncidentsCount}
    >
      {backendError && (
        <div className="mb-6 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-200">
          {backendError}
        </div>
      )}

      {activePage === "dashboard" && (
        <OverviewDashboard
          analytics={analytics}
          incidents={incidents}
          memoryOverview={memoryOverview}
          status={status}
          onNavigate={setActivePage}
        />
      )}
      {activePage === "scan" && <ScanContentPage onDataChanged={loadAll} />}
      {activePage === "incidents" && <IncidentCenterPage incidents={incidents} onDataChanged={loadAll} />}
      {activePage === "memory" && <MemoryIntelligencePage overview={memoryOverview} onDataChanged={loadAll} />}
      {activePage === "assistant" && <AssistantPage />}
      {activePage === "policies" && <PoliciesPage policies={policies} onDataChanged={loadAll} />}
      {activePage === "demo" && (
        <LiveDemoPage
          analytics={analytics}
          status={status}
          onDataChanged={loadAll}
          onNavigate={setActivePage}
        />
      )}
      {activePage === "settings" && <SettingsPage status={status} onRefreshAll={loadAll} />}
    </DashboardLayout>
  );
}
