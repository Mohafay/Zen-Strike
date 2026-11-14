"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { PRESETS } from "@/lib/dates";

/** Date range + channel controls, kept in the URL so views are linkable. */
export function RangeFilter({ preset, from, to, showChannel = true }: { preset: string; from?: string; to?: string; showChannel?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const channel = params.get("channel") ?? "all";

  const set = (patch: Record<string, string | null>) => {
    const p = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === "") p.delete(k);
      else p.set(k, v);
    }
    router.push(`${pathname}?${p.toString()}`);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {showChannel && (
        <div className="flex rounded-lg border border-line bg-surface p-0.5 text-sm" role="tablist" aria-label="Channel">
          {[
            ["all", "Combined"],
            ["linkedin", "LinkedIn"],
            ["upwork", "Upwork"],
          ].map(([id, label]) => (
            <button
              key={id}
              role="tab"
              aria-selected={channel === id}
              onClick={() => set({ channel: id === "all" ? null : id })}
              className={`rounded-md px-3 py-1 ${channel === id ? "bg-surface-2 font-medium text-ink" : "text-ink-2 hover:text-ink"}`}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <div className="flex rounded-lg border border-line bg-surface p-0.5 text-sm" aria-label="Date range">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            onClick={() => set({ preset: p.id, from: null, to: null })}
            className={`rounded-md px-3 py-1 ${preset === p.id ? "bg-surface-2 font-medium text-ink" : "text-ink-2 hover:text-ink"}`}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-1 text-sm">
        <input type="date" className="input py-1" value={from ?? ""} onChange={(e) => set({ from: e.target.value, preset: null })} aria-label="From" />
        <span className="text-muted">→</span>
        <input type="date" className="input py-1" value={to ?? ""} onChange={(e) => set({ to: e.target.value, preset: null })} aria-label="To" />
      </div>
    </div>
  );
}
