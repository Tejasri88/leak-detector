import React, { useEffect, useState } from "react";
import { CheckCircle2, Database, KeyRound, Loader2, RefreshCw, RotateCcw, ServerCrash } from "lucide-react";
import { Card } from "@/components/ui/Primitives";
import { api } from "@/services/api";
import type { SystemStatus } from "@/types";

interface SettingsPageProps {
  status: SystemStatus | null;
  onRefreshAll: () => void;
}

export function SettingsPage({ status, onRefreshAll }: SettingsPageProps) {
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const [savingHindsight, setSavingHindsight] = useState(false);
  const [hindsightBaseUrl, setHindsightBaseUrl] = useState("https://api.hindsight.vectorize.io");
  const [hindsightApiKey, setHindsightApiKey] = useState("");
  const [hindsightBankId, setHindsightBankId] = useState("sentinel-org-security");
  const [savingGroq, setSavingGroq] = useState(false);
  const [groqApiKey, setGroqApiKey] = useState("");
  const [groqModel, setGroqModel] = useState("openai/gpt-oss-120b");

  useEffect(() => {
    if (status?.hindsight_base_url) setHindsightBaseUrl(status.hindsight_base_url);
    if (status?.hindsight_bank_id) setHindsightBankId(status.hindsight_bank_id);
    if (status?.groq_model) setGroqModel(status.groq_model);
  }, [status]);

  const handleSaveHindsight = async () => {
    setSavingHindsight(true);
    setTestResult(null);
    try {
      const res = await api.configureHindsight({
        base_url: hindsightBaseUrl,
        api_key: hindsightApiKey,
        bank_id: hindsightBankId,
      });
      setHindsightApiKey("");
      setTestResult(res.detail);
      onRefreshAll();
    } catch (err) {
      setTestResult(err instanceof Error ? err.message : "Could not save Hindsight settings.");
    } finally {
      setSavingHindsight(false);
    }
  };

  const handleSaveGroq = async () => {
    setSavingGroq(true);
    setTestResult(null);
    try {
      const res = await api.configureGroq({
        api_key: groqApiKey,
        model: groqModel,
      });
      setGroqApiKey("");
      setTestResult(`Groq configured for ${res.groq_model}.`);
      onRefreshAll();
    } catch (err) {
      setTestResult(err instanceof Error ? err.message : "Could not save Groq settings.");
    } finally {
      setSavingGroq(false);
    }
  };

  const handleTestHindsight = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await api.testHindsightConnection();
      setTestResult(res.detail);
      onRefreshAll();
    } catch (err) {
      setTestResult(err instanceof Error ? err.message : "Test failed.");
    } finally {
      setTesting(false);
    }
  };

  const handleResetDemo = async () => {
    setResetting(true);
    setResetMessage(null);
    try {
      const res = await api.resetDemoData();
      setResetMessage(res.message);
      onRefreshAll();
    } catch (err) {
      setResetMessage(err instanceof Error ? err.message : "Reset failed.");
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">System Settings &amp; Integrations</h1>
        <p className="text-xs text-slate-400">
          Inspect live integration status for Groq LLM, Hindsight by Vectorize, and database storage.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {/* Hindsight Status */}
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-white">Hindsight Memory</span>
            {status?.hindsight_connected ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-400" />
            ) : (
              <ServerCrash className="h-5 w-5 text-amber-400" />
            )}
          </div>
          <div className="mt-3 space-y-1.5 text-xs text-slate-300">
            <div>
              Status:{" "}
              <strong className={status?.hindsight_connected ? "text-emerald-400" : "text-amber-300"}>
                {status?.hindsight_connected ? "Connected (Live)" : "Demo Fallback Mode"}
              </strong>
            </div>
            <div className="truncate text-slate-400">Base URL: {status?.hindsight_base_url}</div>
            <div className="text-slate-400">Bank ID: {status?.hindsight_bank_id}</div>
            <div className="text-slate-400">
              API Key: {status?.hindsight_api_key_configured ? "Configured" : "Not configured"}
            </div>
          </div>
          <div className="mt-4 space-y-2">
            <input
              type="text"
              value={hindsightBaseUrl}
              onChange={(event) => setHindsightBaseUrl(event.target.value)}
              placeholder="https://api.hindsight.vectorize.io"
              aria-label="Hindsight base URL"
              className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 text-xs text-white outline-none placeholder:text-slate-600 focus:border-blue-500"
            />
            <input
              type="password"
              value={hindsightApiKey}
              onChange={(event) => setHindsightApiKey(event.target.value)}
              placeholder={status?.hindsight_api_key_configured ? "Enter a new API key" : "Hindsight API key"}
              aria-label="Hindsight API key"
              className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 text-xs text-white outline-none placeholder:text-slate-600 focus:border-blue-500"
            />
            <input
              type="text"
              value={hindsightBankId}
              onChange={(event) => setHindsightBankId(event.target.value)}
              placeholder="sentinel-org-security"
              aria-label="Hindsight bank ID"
              className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 text-xs text-white outline-none placeholder:text-slate-600 focus:border-blue-500"
            />
            <button
              onClick={handleSaveHindsight}
              disabled={savingHindsight || !hindsightBaseUrl.trim() || !hindsightBankId.trim()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 py-2 text-xs font-medium text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {savingHindsight ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <KeyRound className="h-3.5 w-3.5" />}
              Save &amp; Connect
            </button>
          </div>
          <button
            onClick={handleTestHindsight}
            disabled={testing}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-blue-500/40 bg-blue-500/15 py-2 text-xs font-medium text-blue-200 hover:bg-blue-500/25"
          >
            {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            Test Hindsight Connection
          </button>
          {testResult && <p className="mt-2 text-[11px] text-slate-300">{testResult}</p>}
        </Card>

        {/* Groq Status */}
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-white">Groq LLM Inference</span>
            <KeyRound className={`h-5 w-5 ${status?.groq_connected ? "text-emerald-400" : "text-amber-400"}`} />
          </div>
          <div className="mt-3 space-y-1.5 text-xs text-slate-300">
            <div>
              Status:{" "}
              <strong className={status?.groq_connected ? "text-emerald-400" : "text-amber-300"}>
                {status?.groq_connected ? "Configured" : "Not Configured (Deterministic Fallback)"}
              </strong>
            </div>
            <div className="text-slate-400">Model: {status?.groq_model}</div>
            <div className="text-slate-400">API Key: {status?.groq_connected ? "•••••••• (Loaded from env)" : "Missing GROQ_API_KEY"}</div>
          </div>
          <div className="mt-4 space-y-2">
            <input
              type="password"
              value={groqApiKey}
              onChange={(event) => setGroqApiKey(event.target.value)}
              placeholder={status?.groq_connected ? "Enter a new Groq API key" : "Groq API key"}
              aria-label="Groq API key"
              className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 text-xs text-white outline-none placeholder:text-slate-600 focus:border-blue-500"
            />
            <input
              type="text"
              value={groqModel}
              onChange={(event) => setGroqModel(event.target.value)}
              placeholder="openai/gpt-oss-120b"
              aria-label="Groq model"
              className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 text-xs text-white outline-none placeholder:text-slate-600 focus:border-blue-500"
            />
            <button
              onClick={handleSaveGroq}
              disabled={savingGroq || !groqApiKey.trim() || !groqModel.trim()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 py-2 text-xs font-medium text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {savingGroq ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <KeyRound className="h-3.5 w-3.5" />}
              Save Groq Key
            </button>
          </div>
          {testResult && savingGroq === false && <p className="mt-2 text-[11px] text-slate-300">{testResult}</p>}
        </Card>

        {/* Storage & Demo Controls */}
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-white">Storage &amp; Demo Data</span>
            <Database className="h-5 w-5 text-blue-400" />
          </div>
          <div className="mt-3 space-y-1.5 text-xs text-slate-300">
            <div>
              Engine: <strong>{status?.database_engine || "SQLite"}</strong>
            </div>
            <div className="text-slate-400">PostgreSQL supported via DATABASE_URL</div>
          </div>
          <button
            onClick={handleResetDemo}
            disabled={resetting}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-900 py-2 text-xs font-medium text-slate-200 hover:border-red-500/40"
          >
            {resetting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />}
            Reset Synthetic Demo Data
          </button>
          {resetMessage && <p className="mt-2 text-[11px] text-emerald-300">{resetMessage}</p>}
        </Card>
      </div>

      {/* Setup Instructions */}
      <Card className="p-6">
        <h2 className="text-sm font-semibold text-white">Environment Setup Instructions (.env)</h2>
        <p className="mt-1 text-xs text-slate-400">
          Copy <code className="text-blue-300">.env.example</code> to <code className="text-blue-300">.env</code> in the project root and restart the backend server to activate live Hindsight and Groq inference.
        </p>
        <pre className="mt-4 overflow-x-auto rounded-xl border border-slate-800 bg-[#070B14] p-4 font-mono text-xs leading-relaxed text-slate-200">
{`GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=openai/gpt-oss-120b

# Option A: Hindsight Cloud
HINDSIGHT_BASE_URL=https://api.hindsight.vectorize.io
HINDSIGHT_API_KEY=your_hindsight_api_key

# Option B: Local Hindsight Docker
# docker run -it --pull always --name hindsight -p 8888:8888 -p 9999:9999 \\
#   -e HINDSIGHT_API_LLM_API_KEY=$GROQ_API_KEY -v hindsight-data:/home/hindsight/.pg0 \\
#   ghcr.io/vectorize-io/hindsight:latest
HINDSIGHT_BASE_URL=http://localhost:8888
HINDSIGHT_BANK_ID=sentinel-org-security

DATABASE_URL=sqlite:///./knowledge_leaks.db`}
        </pre>
      </Card>
    </div>
  );
}
