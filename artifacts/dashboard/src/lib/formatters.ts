export function formatMs(ms: number | undefined | null): string {
  if (ms == null) return "0s";
  const totalSeconds = Math.floor(ms / 1000);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  if (m > 0) {
    return `${m}m ${s}s`;
  }
  return `${s}s`;
}

export function formatPercent(val: number | undefined | null): string {
  if (val == null) return "0.0%";
  return `${(val * 100).toFixed(1)}%`;
}

export function formatNumber(val: number | undefined | null): string {
  if (val == null) return "0";
  return new Intl.NumberFormat("en-US").format(Math.round(val));
}

export function formatCurrency(val: number | undefined | null, symbol = "₹"): string {
  if (val == null) return `${symbol}0`;
  const rounded = Math.round(val);
  if (rounded >= 10_000_00) return `${symbol}${(rounded / 100000).toFixed(1)}L`;
  if (rounded >= 1000) return `${symbol}${new Intl.NumberFormat("en-IN").format(rounded)}`;
  return `${symbol}${rounded}`;
}

export function getHealthColor(score: number | undefined | null): string {
  if (score == null) return "text-gray-500";
  if (score >= 80) return "text-green-600";
  if (score >= 60) return "text-amber-600";
  return "text-red-600";
}

export function getHealthBg(score: number | undefined | null): string {
  if (score == null) return "bg-gray-100";
  if (score >= 80) return "bg-green-100";
  if (score >= 60) return "bg-amber-100";
  return "bg-red-100";
}

export function getStatusColor(status: string | undefined | null): string {
  if (!status) return "text-gray-500";
  const s = status.toLowerCase();
  if (s === "healthy" || s === "online" || s === "active") return "text-green-600";
  if (s === "degraded" || s === "warning") return "text-amber-600";
  if (s === "offline" || s === "critical" || s === "error" || s === "down") return "text-red-600";
  return "text-blue-600";
}
