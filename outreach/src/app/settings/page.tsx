import { getSettings } from "@/lib/settings";
import { recentRuns } from "@/lib/runner";
import { allConversations } from "@/lib/queries";
import { SettingsForm } from "@/components/SettingsForm";
import { DemoData } from "@/components/DemoData";

export const dynamic = "force-dynamic";

export default function SettingsPage() {
  const s = getSettings();
  const runs = recentRuns(12);
  const demo = allConversations().filter((c) => c.source === "seed").length;
  return (
    <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <SettingsForm initial={s} />
      </div>
      <div className="space-y-6 lg:pt-12">
        <section className="card p-5">
          <h2 className="mb-3 font-medium">Recent syncs</h2>
          {!runs.length ? (
            <p className="text-sm text-muted">No syncs yet. Log in first (see README), then press Sync now.</p>
          ) : (
            <ul className="divide-y divide-[var(--border)] text-sm">
              {runs.map((r) => (
                <li key={r.id} className="py-2">
                  <div className="flex justify-between gap-2">
                    <span className="font-medium capitalize">
                      {r.source} <span className="font-normal text-muted">· {r.trigger}</span>
                    </span>
                    <span style={{ color: r.status === "error" ? "var(--critical)" : r.status === "ok" ? "var(--good-text)" : "var(--text-2)" }}>
                      {r.status === "error" ? "✕ failed" : r.status === "ok" ? "✓ done" : r.status === "skipped" ? "– skipped" : "… running"}
                    </span>
                  </div>
                  <div className="text-xs text-muted">
                    {new Date(r.startedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })} · {r.threadsOpened} threads read · {r.messagesAdded} new messages
                    {r.proposalsSeen ? ` · ${r.proposalsSeen} proposals` : ""}
                  </div>
                  {r.error && <div className="mt-1 text-xs" style={{ color: "var(--critical)" }}>{r.error}</div>}
                </li>
              ))}
            </ul>
          )}
        </section>
        <DemoData count={demo} />
      </div>
    </div>
  );
}
