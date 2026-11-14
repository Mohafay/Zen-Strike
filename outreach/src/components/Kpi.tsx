export function Kpi({ label, value, sub, sub2 }: { label: string; value: string; sub?: string; sub2?: string }) {
  return (
    <div className="card p-4">
      <div className="text-sm text-ink-2">{label}</div>
      <div className="mt-1 text-3xl font-semibold tracking-tight">{value}</div>
      {sub && <div className="mt-1 text-sm text-ink-2">{sub}</div>}
      {sub2 && <div className="text-sm text-muted">{sub2}</div>}
    </div>
  );
}
