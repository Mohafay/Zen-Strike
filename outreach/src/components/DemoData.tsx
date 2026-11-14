"use client";

import { useTransition } from "react";
import { demoDataAction } from "@/app/actions";

export function DemoData({ count }: { count: number }) {
  const [pending, start] = useTransition();
  return (
    <section className="card p-5">
      <h2 className="mb-1 font-medium">Demo data</h2>
      <p className="mb-3 text-sm text-ink-2">
        {count ? `${count} demo conversations are mixed into your numbers.` : "No demo data loaded."}
      </p>
      {count ? (
        <button className="btn" disabled={pending} onClick={() => start(() => demoDataAction("clear"))}>
          Remove demo data
        </button>
      ) : (
        <button className="btn" disabled={pending} onClick={() => start(() => demoDataAction("seed"))}>
          Load demo data
        </button>
      )}
    </section>
  );
}
