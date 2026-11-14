"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { LABELS, LABEL_NAMES } from "@/lib/schema";

export function ConvFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");

  const set = (k: string, v: string) => {
    const p = new URLSearchParams(params.toString());
    if (v) p.set(k, v);
    else p.delete(k);
    p.delete("page");
    router.push(`${pathname}?${p}`);
  };

  useEffect(() => {
    const t = setTimeout(() => {
      if ((params.get("q") ?? "") !== q) set("q", q);
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  return (
    <div className="flex flex-wrap gap-2">
      <input className="input w-56" placeholder="Search name, company, job…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
      <select className="input" value={params.get("status") ?? "all"} onChange={(e) => set("status", e.target.value === "all" ? "" : e.target.value)} aria-label="Status">
        <option value="all">Any status</option>
        <option value="replied">Replied</option>
        <option value="no_reply">No reply</option>
        <option value="positive">Positive</option>
        <option value="meeting">Meeting held</option>
        <option value="ignored">Ignored (inbound / excluded / before start)</option>
      </select>
      <select className="input" value={params.get("label") ?? ""} onChange={(e) => set("label", e.target.value)} aria-label="Label">
        <option value="">Any label</option>
        <option value="none">No label</option>
        {LABELS.map((l) => (
          <option key={l} value={l}>
            {LABEL_NAMES[l]}
          </option>
        ))}
      </select>
    </div>
  );
}
