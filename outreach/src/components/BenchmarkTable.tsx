import { BENCHMARKS, compare, fmtRange } from "@/lib/benchmarks";
import type { Funnel } from "@/lib/metrics";
import { pct } from "@/lib/format";

const valueFor = (id: string, li: Funnel, up: Funnel) =>
  ({
    li_reply: [li.replyRate, li.contacted],
    li_meeting: [li.meetingRate, li.contacted],
    up_reply: [up.replyRate, up.contacted],
    up_reply_ai: [up.replyRate, up.contacted],
    up_shortlist: [up.shortlistRate, up.contacted],
    up_win: [up.winRate, up.contacted],
  })[id] as [number, number];

const STATUS = {
  above: { icon: "▲", label: "Above", color: "var(--good-text)" },
  within: { icon: "●", label: "On target", color: "var(--text-2)" },
  below: { icon: "▼", label: "Below", color: "var(--critical)" },
};

/** You vs. benchmark, with a bullet bar: the shaded band is the benchmark, the tick is you. */
export function BenchmarkTable({ li, up, channel }: { li: Funnel; up: Funnel; channel: string }) {
  const rows = BENCHMARKS.filter((b) => channel === "all" || b.channel === channel);
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] text-sm">
        <thead className="text-left text-ink-2">
          <tr className="border-b border-line">
            <th className="py-2 pr-3 font-medium">Metric</th>
            <th className="py-2 pr-3 text-right font-medium">You</th>
            <th className="py-2 pr-3 text-right font-medium">Benchmark</th>
            <th className="w-[34%] py-2 pr-3 font-medium"><span className="sr-only">Comparison</span></th>
            <th className="py-2 font-medium">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((b) => {
            const [v, n] = valueFor(b.id, li, up);
            const st = STATUS[compare(v, b.range)];
            const scale = Math.max(b.range[1] * 1.6, v * 1.1, 0.01);
            const small = n < 30;
            return (
              <tr key={b.id} className="border-b border-line last:border-0">
                <td className="py-2.5 pr-3">
                  <div className="flex items-center gap-2">
                    <span className="inline-block h-2 w-2 rounded-full" style={{ background: b.channel === "linkedin" ? "var(--li)" : "var(--up)" }} aria-hidden />
                    <span>
                      {b.channel === "linkedin" ? "LinkedIn" : "Upwork"} · {b.metric}
                    </span>
                  </div>
                  {b.note && <div className="ml-4 text-xs text-muted">{b.note}</div>}
                </td>
                <td className="py-2.5 pr-3 text-right font-semibold">
                  {pct(v)}
                  <div className="text-xs font-normal text-muted">n = {n}</div>
                </td>
                <td className="py-2.5 pr-3 text-right text-ink-2">{fmtRange(b.range)}</td>
                <td className="py-2.5 pr-3">
                  <div className="relative h-3 rounded bg-surface-2" title={`You ${pct(v)} vs benchmark ${fmtRange(b.range)}`}>
                    <div
                      className="absolute inset-y-0 rounded"
                      style={{
                        left: `${(b.range[0] / scale) * 100}%`,
                        width: `max(${((b.range[1] - b.range[0]) / scale) * 100}%, 3px)`,
                        background: "var(--muted)",
                        opacity: 0.45,
                      }}
                    />
                    <div className="absolute -inset-y-1 w-[3px] rounded" style={{ left: `calc(${Math.min(v / scale, 1) * 100}% - 1px)`, background: "var(--text)" }} />
                  </div>
                </td>
                <td className="py-2.5 whitespace-nowrap" style={{ color: st.color }}>
                  <span aria-hidden>{st.icon}</span> {st.label}
                  {small && <div className="text-xs text-muted">small sample</div>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
