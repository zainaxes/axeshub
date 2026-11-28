export function formatMoney(amount: number | string | null | undefined, currency = "PKR"): string {
  const num = Number(amount || 0);
  const symbol = currency.toUpperCase().includes("USD")
    ? "$"
    : currency.toUpperCase().includes("EUR")
      ? "€"
      : currency.toUpperCase().includes("GBP")
        ? "£"
        : "Rs.";
  if (!Number.isFinite(num)) return `${symbol} 0`;
  const formatted = Math.round(num).toLocaleString("en-US");
  return symbol.length === 1 ? `${symbol}${formatted}` : `${symbol} ${formatted}`;
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatShortDate(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function slugifyText(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
