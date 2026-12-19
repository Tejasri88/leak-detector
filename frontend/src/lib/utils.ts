import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function severityBadgeClass(severity: string): string {
  switch (severity) {
    case "Critical":
      return "bg-red-500/15 text-red-400 border-red-500/30";
    case "High":
      return "bg-orange-500/15 text-orange-400 border-orange-500/30";
    case "Medium":
      return "bg-yellow-500/15 text-yellow-400 border-yellow-500/30";
    default:
      return "bg-blue-500/15 text-blue-400 border-blue-500/30";
  }
}

export function statusBadgeClass(status: string): string {
  switch (status) {
    case "resolved":
      return "bg-emerald-500/15 text-emerald-400 border-emerald-500/30";
    case "escalated":
      return "bg-red-500/15 text-red-400 border-red-500/30";
    case "false_positive":
      return "bg-slate-500/20 text-slate-300 border-slate-500/30";
    default:
      return "bg-amber-500/15 text-amber-300 border-amber-500/30";
  }
}

export function formatRelativeDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
