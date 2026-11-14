/** Benchmarks you gave. Ranges are [low, high]; a single number is stored as [n, n]. */
export type Benchmark = {
  id: string;
  channel: "linkedin" | "upwork";
  metric: string;
  range: [number, number];
  note?: string;
};

export const BENCHMARKS: Benchmark[] = [
  { id: "li_reply", channel: "linkedin", metric: "Reply rate", range: [0.072, 0.072] },
  {
    id: "li_meeting",
    channel: "linkedin",
    metric: "Meetings / contacted",
    range: [0.013, 0.013],
    note: "Benchmark is per connected prospect; here it is per person you messaged first.",
  },
  {
    id: "up_reply",
    channel: "upwork",
    metric: "Reply rate",
    range: [0.15, 0.15],
    note: "18–28% is typical for AI work.",
  },
  { id: "up_reply_ai", channel: "upwork", metric: "Reply rate (AI work)", range: [0.18, 0.28] },
  {
    id: "up_shortlist",
    channel: "upwork",
    metric: "Shortlist rate",
    range: [0.12, 0.22],
    note: "Upwork doesn't show shortlists to freelancers. Counted as interviewing, offer or hired.",
  },
  { id: "up_win", channel: "upwork", metric: "Win rate", range: [0.06, 0.12] },
];

export type BenchStatus = "above" | "within" | "below";

export function compare(value: number, range: [number, number]): BenchStatus {
  if (value > range[1] + 1e-9) return "above";
  if (value < range[0] - 1e-9) return "below";
  return "within";
}

export function fmtRange(r: [number, number]) {
  const p = (x: number) => `${+(x * 100).toFixed(1)}%`;
  return r[0] === r[1] ? p(r[0]) : `${p(r[0])}–${p(r[1])}`;
}
