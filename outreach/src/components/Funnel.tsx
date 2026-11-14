import type { Funnel as F } from "@/lib/metrics";
import { num, pct } from "@/lib/format";

/** Horizontal funnel: bar length = share of contacted; ordinal blue ramp darkens down the funnel. */
export function Funnel({ f }: { f: F }) {
  const stages = [
    { name: "Contacted", n: f.contacted, color: "var(--f1)", note: "" },
    { name: "Replied", n: f.replied, color: "var(--f2)", note: `${pct(f.replyRate)} of contacted` },
    { name: "Positive", n: f.positive, color: "var(--f3)", note: `${pct(f.positiveOfReplies)} of replies` },
    { name: "Meetings", n: f.meetings, color: "var(--f4)", note: `${pct(f.meetingOfReplies)} of replies` },
  ];
  const max = Math.max(f.contacted, 1);
  return (
    <div className="space-y-3">
      {stages.map((s) => {
        const w = (s.n / max) * 100;
        return (
          <div key={s.name} className="grid grid-cols-[84px_1fr] items-center gap-3 sm:grid-cols-[96px_1fr_150px]" title={`${s.name}: ${num(s.n)} (${pct(s.n / max)} of contacted)`}>
            <div className="text-sm text-ink-2">{s.name}</div>
            <div className="relative h-7 rounded bg-surface-2">
              <div className="h-7 rounded-r-[4px]" style={{ width: `max(${w}%, 2px)`, background: s.color }} />
              <span className="absolute inset-y-0 left-2 flex items-center text-sm font-semibold" style={{ color: w > 12 ? "#fff" : "var(--text)", left: w > 12 ? 8 : `calc(${w}% + 8px)` }}>
                {num(s.n)}
              </span>
            </div>
            <div className="col-span-2 -mt-2 text-xs text-muted sm:col-span-1 sm:mt-0">{s.note || `${pct(1, 0)}`}</div>
          </div>
        );
      })}
    </div>
  );
}
