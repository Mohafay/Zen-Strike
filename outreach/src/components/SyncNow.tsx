"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type Run = { id: number; source: string; status: string; startedAt: number; finishedAt: number | null; error: string | null };

function ago(ms: number) {
  const m = Math.round((Date.now() - ms) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h} h ago` : `${Math.round(h / 24)} d ago`;
}

/** Header control: start a sync, show progress, and refresh the page data when a run ends. */
export function SyncNow() {
  const router = useRouter();
  const [running, setRunning] = useState<Run | null>(null);
  const [last, setLast] = useState<Run | null>(null);
  const [msg, setMsg] = useState("");
  const [source, setSource] = useState("all");
  const wasRunning = useRef(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const r = await fetch("/api/sync", { cache: "no-store" }).then((x) => x.json());
        setRunning(r.running);
        setLast(r.last);
        if (wasRunning.current && !r.running) router.refresh();
        wasRunning.current = !!r.running;
        timer = setTimeout(poll, r.running ? 4000 : 60000);
      } catch {
        timer = setTimeout(poll, 60000);
      }
    };
    poll();
    // Keep the dashboard live even when a scheduled sync ran in the background.
    const refresh = setInterval(() => router.refresh(), 120000);
    return () => {
      clearTimeout(timer);
      clearInterval(refresh);
    };
  }, [router]);

  const start = async () => {
    setMsg("");
    const r = await fetch("/api/sync", { method: "POST", body: JSON.stringify({ source }) }).then((x) => x.json());
    if (!r.started) setMsg(r.reason);
    else {
      wasRunning.current = true;
      setRunning({ id: 0, source, status: "running", startedAt: Date.now(), finishedAt: null, error: null });
      setTimeout(() => fetch("/api/sync").then((x) => x.json()).then((x) => setRunning(x.running)), 2500);
    }
  };

  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="hidden text-muted sm:inline" aria-live="polite">
        {running
          ? `Syncing ${running.source}…`
          : msg ||
            (last
              ? `Last sync ${ago(last.finishedAt ?? last.startedAt)}${last.status === "error" ? " · failed" : ""}`
              : "Never synced")}
      </span>
      <select className="input py-1" value={source} onChange={(e) => setSource(e.target.value)} aria-label="Source to sync">
        <option value="all">All</option>
        <option value="linkedin">LinkedIn</option>
        <option value="upwork">Upwork</option>
      </select>
      <button className="btn btn-primary" onClick={start} disabled={!!running}>
        {running ? "Syncing…" : "Sync now"}
      </button>
    </div>
  );
}
