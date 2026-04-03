export function formatCurrency(value: number, digits = 2) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: digits,
    minimumFractionDigits: digits
  }).format(value);
}

export function formatSol(value: number, digits = 2) {
  return `${new Intl.NumberFormat("en-US", {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits
  }).format(value)} SOL`;
}

export function formatCompact(value: number) {
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 2
  }).format(value);
}

export function formatRelativeTime(input: string) {
  const target = new Date(input).getTime();
  const diff = target - Date.now();
  const abs = Math.abs(diff);

  const minutes = Math.floor(abs / (1000 * 60));
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days > 0) {
    return `${diff >= 0 ? "in" : ""} ${days}d`.trim();
  }

  if (hours > 0) {
    return `${diff >= 0 ? "in" : ""} ${hours}h`.trim();
  }

  return `${diff >= 0 ? "in" : ""} ${Math.max(1, minutes)}m`.trim();
}

export function formatCountdown(input: string) {
  const diff = new Date(input).getTime() - Date.now();
  if (diff <= 0) {
    return "Expired";
  }

  const totalSeconds = Math.floor(diff / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return `${hours.toString().padStart(2, "0")}:${minutes
    .toString()
    .padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
}

export function shortAddress(value?: string | null) {
  if (!value) {
    return "Not connected";
  }

  return `${value.slice(0, 4)}...${value.slice(-4)}`;
}

