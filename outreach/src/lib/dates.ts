export const DAY = 86_400_000;

export function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function toISODate(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function parseISODate(s: string | undefined | null): Date | null {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export const PRESETS = [
  { id: "7d", label: "7 days", days: 7 },
  { id: "30d", label: "30 days", days: 30 },
  { id: "90d", label: "90 days", days: 90 },
  { id: "ytd", label: "Year to date", days: null },
  { id: "all", label: "All time", days: null },
] as const;

export type RangeInput = { preset?: string; from?: string; to?: string };

/** Resolves the URL's range params to [from, to) in epoch ms plus a label. */
export function resolveRange(r: RangeInput, now = new Date()): { from: number; to: number; preset: string; label: string } {
  const today = startOfDay(now);
  const end = today.getTime() + DAY;
  const f = parseISODate(r.from);
  const t = parseISODate(r.to);
  if (f || t) {
    const from = (f ?? new Date(2000, 0, 1)).getTime();
    const to = t ? t.getTime() + DAY : end;
    return { from, to, preset: "custom", label: `${r.from ?? "start"} → ${r.to ?? "today"}` };
  }
  const id = r.preset ?? "90d";
  if (id === "all") return { from: 0, to: end, preset: id, label: "All time" };
  if (id === "ytd") return { from: new Date(now.getFullYear(), 0, 1).getTime(), to: end, preset: id, label: "Year to date" };
  const p = PRESETS.find((x) => x.id === id && x.days) ?? PRESETS[2];
  return { from: end - (p.days as number) * DAY, to: end, preset: p.id, label: `Last ${p.label}` };
}

export function fmtDate(ms: number | null | undefined) {
  if (!ms) return "—";
  return new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
