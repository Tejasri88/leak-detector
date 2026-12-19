import React from "react";
import { BrainCircuit, Info } from "lucide-react";
import { cn, severityBadgeClass, statusBadgeClass } from "@/lib/utils";

export function Card({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-xl border border-slate-800/90 bg-[#0D1322]/90 shadow-[0_8px_30px_rgba(0,0,0,0.35)]",
        className
      )}
    >
      {children}
    </div>
  );
}

export function SeverityBadge({ severity }: { severity: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold tracking-wide",
        severityBadgeClass(severity)
      )}
    >
      {severity}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const label = status.replace("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium",
        statusBadgeClass(status)
      )}
    >
      {label}
    </span>
  );
}

export function MemoryModeBanner({
  hindsightConnected,
  groqConnected,
  onNavigateSettings,
}: {
  hindsightConnected: boolean;
  groqConnected: boolean;
  onNavigateSettings?: () => void;
}) {
  if (hindsightConnected && groqConnected) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
        <div className="flex items-center gap-2">
          <BrainCircuit className="h-4 w-4 text-emerald-400" />
          <span>
            <strong>Live Persistent Memory &amp; AI Active:</strong> Hindsight by Vectorize and Groq LLM are connected.
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-500/30 bg-blue-500/10 px-4 py-2.5 text-xs text-blue-200">
      <div className="flex items-center gap-2">
        <Info className="h-4 w-4 shrink-0 text-blue-400" />
        <span>
          <strong>Demo Mode Active:</strong>{" "}
          {!hindsightConnected && "Hindsight server not connected (using local audit-log demo fallback). "}
          {!groqConnected && "Groq API key not set (using deterministic security rules engine). "}
          Synthetic incidents are clearly tagged.
        </span>
      </div>
      {onNavigateSettings && (
        <button
          onClick={onNavigateSettings}
          className="rounded-md border border-blue-400/40 bg-blue-500/20 px-2.5 py-1 font-medium text-blue-200 transition hover:bg-blue-500/30"
        >
          Configure Credentials
        </button>
      )}
    </div>
  );
}
