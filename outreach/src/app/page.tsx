import { Suspense } from "react";
import { allConversations } from "@/lib/queries";
import { getSettings } from "@/lib/settings";
import { resolveRange } from "@/lib/dates";
import { funnelOf, inRange, trend, type Funnel as F } from "@/lib/metrics";
import { num, pct } from "@/lib/format";
import { Kpi } from "@/components/Kpi";
import { Funnel } from "@/components/Funnel";
import { TrendCharts, type TrendRow } from "@/components/TrendCharts";
import { BenchmarkTable } from "@/components/BenchmarkTable";
import { RangeFilter } from "@/components/RangeFilter";
import type { Channel } from "@/lib/schema";

export const dynamic = "force-dynamic";

type SP = Promise<Record<string, string | undefined>>;

export default async function Overview({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const settings = getSettings();
  const range = resolveRange(sp);
  const channel = (sp.channel === "linkedin" || sp.channel === "upwork" ? sp.channel : "all") as Channel | "all";
  const rows = allConversations();
  const hasDemo = rows.some((r) => r.source === "seed");

  const scoped = inRange(rows, settings, range.from, range.to, channel === "all" ? undefined : channel);
  const li = funnelOf(inRange(rows, settings, range.from, range.to, "linkedin"));
  const up = funnelOf(inRange(rows, settings, range.from, range.to, "upwork"));
  const f = funnelOf(scoped);
  const t = trend(scoped, range.from, range.to);
  const trendRows: TrendRow[] = t.points.map((p) => {
    const sel = channel === "all" ? p.all : p[channel];
    return {
      bucket: p.bucket,
      linkedin: p.linkedin.contacted,
      upwork: p.upwork.contacted,
      contacted: sel.contacted,
      replyRate: sel.contacted ? sel.replyRate : null,
      positiveRate: sel.contacted ? sel.positiveRate : null,
      meetingRate: sel.contacted ? sel.meetingRate : null,
    };
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Outreach funnel</h1>
          <p className="text-sm text-ink-2">
            {range.label} · counted by the date of your first message · outreach since {settings.startDate}
          </p>
        </div>
        <Suspense>
          <RangeFilter preset={range.preset} from={sp.from} to={sp.to} />
        </Suspense>
      </div>

      {hasDemo && (
        <div className="card border-dashed px-4 py-3 text-sm text-ink-2">
          Showing demo data. Remove it in <a className="underline" href="/settings">Settings</a> before your first real sync.
        </div>
      )}

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Key figures">
        <Kpi label={channel === "upwork" ? "Proposals / people contacted" : "People contacted"} value={num(f.contacted)} sub={channel === "all" ? `LinkedIn ${num(li.contacted)} · Upwork ${num(up.contacted)}` : undefined} />
        <Kpi label="Replied" value={num(f.replied)} sub={`${pct(f.replyRate)} reply rate`} />
        <Kpi label="Positive replies" value={num(f.positive)} sub={`${pct(f.positiveRate)} of contacted`} sub2={`${pct(f.positiveOfReplies)} of replies`} />
        <Kpi label="Meetings held" value={num(f.meetings)} sub={`${pct(f.meetingRate, 2)} of contacted`} sub2={`${pct(f.meetingOfReplies)} of replies`} />
      </section>

      <div className="grid gap-6 lg:grid-cols-[2fr_3fr]">
        <section className="card p-5">
          <h2 className="mb-4 font-medium">Funnel</h2>
          <Funnel f={f} />
          {channel !== "linkedin" && (
            <p className="mt-4 text-xs text-muted">
              Upwork: {num(up.shortlisted)} shortlisted ({pct(up.shortlistRate)}) · {num(up.won)} won ({pct(up.winRate)})
            </p>
          )}
        </section>
        <section className="card p-5">
          <h2 className="mb-4 font-medium">By channel</h2>
          <ChannelTable li={li} up={up} all={funnelOf(inRange(rows, settings, range.from, range.to))} />
        </section>
      </div>

      <section className="card p-5">
        <h2 className="mb-4 font-medium">Trend</h2>
        <TrendCharts rows={trendRows} size={t.size} channel={channel} />
      </section>

      <section className="card p-5">
        <h2 className="mb-1 font-medium">Against benchmarks</h2>
        <p className="mb-3 text-sm text-ink-2">The grey band is the benchmark; the dark tick is you.</p>
        <BenchmarkTable li={li} up={up} channel={channel} />
      </section>
    </div>
  );
}

function ChannelTable({ li, up, all }: { li: F; up: F; all: F }) {
  const rows: [string, F, string | null][] = [
    ["LinkedIn", li, "var(--li)"],
    ["Upwork", up, "var(--up)"],
    ["Combined", all, null],
  ];
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[520px] text-sm">
        <thead className="text-right text-ink-2">
          <tr className="border-b border-line">
            <th className="py-2 text-left font-medium">Channel</th>
            <th className="py-2 font-medium">Contacted</th>
            <th className="py-2 font-medium">Replied</th>
            <th className="py-2 font-medium">Positive</th>
            <th className="py-2 font-medium">Meetings</th>
            <th className="py-2 font-medium">Mtg / replies</th>
          </tr>
        </thead>
        <tbody className="text-right">
          {rows.map(([name, f, color]) => (
            <tr key={name} className={`border-b border-line last:border-0 ${color ? "" : "font-semibold"}`}>
              <td className="py-2.5 text-left">
                <span className="inline-flex items-center gap-2">
                  {color && <span className="h-2 w-2 rounded-full" style={{ background: color }} aria-hidden />}
                  {name}
                </span>
              </td>
              <td>{num(f.contacted)}</td>
              <td>
                {num(f.replied)} <span className="text-muted">({pct(f.replyRate)})</span>
              </td>
              <td>
                {num(f.positive)} <span className="text-muted">({pct(f.positiveRate)})</span>
              </td>
              <td>
                {num(f.meetings)} <span className="text-muted">({pct(f.meetingRate, 2)})</span>
              </td>
              <td>{pct(f.meetingOfReplies)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
