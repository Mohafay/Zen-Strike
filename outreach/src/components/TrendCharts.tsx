"use client";

import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export type TrendRow = {
  bucket: string;
  linkedin: number;
  upwork: number;
  contacted: number;
  replyRate: number | null;
  meetingRate: number | null;
  positiveRate: number | null;
};

const axis = { stroke: "var(--muted)", fontSize: 12, tickLine: false, axisLine: false } as const;
const tooltipStyle = {
  contentStyle: { background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 13, color: "var(--text)" },
  labelStyle: { color: "var(--text-2)", marginBottom: 4 },
  itemStyle: { color: "var(--text)", padding: 0 },
};

/** Volume per bucket (stacked by channel) and rates per bucket. Separate charts: counts and % never share an axis. */
export function TrendCharts({ rows, size, channel }: { rows: TrendRow[]; size: string; channel: string }) {
  if (!rows.length) return <p className="text-sm text-muted">No outreach in this range yet.</p>;
  const showLi = channel !== "upwork";
  const showUp = channel !== "linkedin";
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <figure>
        <figcaption className="mb-2 text-sm font-medium">People contacted per {size}</figcaption>
        <div className="h-60">
          <ResponsiveContainer initialDimension={{ width: 520, height: 240 }}>
            <BarChart data={rows} margin={{ top: 4, right: 4, left: -16, bottom: 0 }} barCategoryGap="20%">
              <CartesianGrid vertical={false} stroke="var(--grid)" />
              <XAxis dataKey="bucket" {...axis} minTickGap={16} />
              <YAxis {...axis} allowDecimals={false} />
              <Tooltip {...tooltipStyle} cursor={{ fill: "var(--surface-2)" }} />
              <Legend wrapperStyle={{ fontSize: 12, color: "var(--text-2)" }} iconType="circle" iconSize={8} />
              {showLi && <Bar dataKey="linkedin" name="LinkedIn" stackId="v" fill="var(--li)" stroke="var(--surface)" strokeWidth={1} radius={showUp ? 0 : [4, 4, 0, 0]} isAnimationActive={false} />}
              {showUp && <Bar dataKey="upwork" name="Upwork" stackId="v" fill="var(--up)" stroke="var(--surface)" strokeWidth={1} radius={[4, 4, 0, 0]} isAnimationActive={false} />}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </figure>
      <figure>
        <figcaption className="mb-2 text-sm font-medium">Rates per {size} (% of contacted)</figcaption>
        <div className="h-60">
          <ResponsiveContainer initialDimension={{ width: 520, height: 240 }}>
            <LineChart data={rows} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--grid)" />
              <XAxis dataKey="bucket" {...axis} minTickGap={16} />
              <YAxis {...axis} tickFormatter={(v) => `${Math.round(v * 100)}%`} />
              <Tooltip
                {...tooltipStyle}
                formatter={(v) => (typeof v === "number" ? `${(v * 100).toFixed(1)}%` : "—")}
                cursor={{ stroke: "var(--muted)", strokeDasharray: "3 3" }}
              />
              <Legend wrapperStyle={{ fontSize: 12, color: "var(--text-2)" }} iconType="circle" iconSize={8} />
              <Line dataKey="replyRate" name="Reply rate" stroke="var(--f2)" strokeWidth={2} dot={false} activeDot={{ r: 4 }} connectNulls isAnimationActive={false} />
              <Line dataKey="positiveRate" name="Positive rate" stroke="var(--up)" strokeWidth={2} dot={false} activeDot={{ r: 4 }} connectNulls isAnimationActive={false} />
              <Line dataKey="meetingRate" name="Meeting rate" stroke="var(--good)" strokeWidth={2} dot={false} activeDot={{ r: 4 }} connectNulls isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </figure>
    </div>
  );
}
