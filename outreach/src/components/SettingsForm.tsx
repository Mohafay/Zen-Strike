"use client";

import { useState, useTransition } from "react";
import { saveSettingsAction } from "@/app/actions";
import type { Settings } from "@/lib/settings";

const lines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);

export function SettingsForm({ initial }: { initial: Settings }) {
  const [s, setS] = useState(initial);
  const [schedule, setSchedule] = useState(initial.syncCron.split("|").join("\n"));
  const [names, setNames] = useState(initial.myNames.join("\n"));
  const [excl, setExcl] = useState(initial.exclusions.join("\n"));
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const up = <K extends keyof Settings>(k: K, v: Settings[K]) => setS((x) => ({ ...x, [k]: v }));

  const save = () =>
    start(async () => {
      const r = await saveSettingsAction({ ...s, syncCron: lines(schedule).join("|"), myNames: lines(names), exclusions: lines(excl) });
      setMsg(r.ok ? { ok: true, text: "Saved." } : { ok: false, text: r.error ?? "Could not save." });
    });

  return (
    <div className="space-y-6">
      <Section title="What counts as AI automation outreach">
        <Field label="Start date" hint="Only conversations where your first message is on or after this date are counted.">
          <input type="date" className="input" value={s.startDate} onChange={(e) => up("startDate", e.target.value)} />
        </Field>
        <Field label="Exclusions" hint="One keyword per line. Any conversation whose person, company, headline or job title contains it is left out (e.g. old clients, friends, recruiters).">
          <textarea className="input h-24 w-full font-mono" value={excl} onChange={(e) => setExcl(e.target.value)} />
        </Field>
        <Field label="Your display names" hint="One per line, exactly as shown in LinkedIn and Upwork. Needed for Upwork to tell your messages from the client's.">
          <textarea className="input h-16 w-full font-mono" value={names} onChange={(e) => setNames(e.target.value)} placeholder="Your Name" />
        </Field>
      </Section>

      <Section title="Sync schedule">
        <Field label="Run at" hint='Cron expressions in your local time, one per line. Default is three reads a day. Leave empty to only sync by hand. "20 9 * * *" means 09:20 every day.'>
          <textarea className="input h-20 w-full font-mono" value={schedule} onChange={(e) => setSchedule(e.target.value)} />
        </Field>
        <Field label="Random delay before a scheduled run (minutes)">
          <input type="number" min={0} max={60} className="input w-24" value={s.scheduleJitterMinutes} onChange={(e) => up("scheduleJitterMinutes", +e.target.value)} />
        </Field>
        <div className="flex flex-wrap gap-6">
          <Check label="Sync LinkedIn" checked={s.linkedinEnabled} onChange={(v) => up("linkedinEnabled", v)} />
          <Check label="Sync Upwork" checked={s.upworkEnabled} onChange={(v) => up("upworkEnabled", v)} />
          <Check label="Label new replies with Claude" checked={s.autoClassify} onChange={(v) => up("autoClassify", v)} />
        </div>
      </Section>

      <Section title="Reading pace (keep it low)">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Max threads per run (per source)">
            <input type="number" min={1} max={60} className="input w-24" value={s.maxThreadsPerRun} onChange={(e) => up("maxThreadsPerRun", +e.target.value)} />
          </Field>
          <Field label="Max threads per day (per source)">
            <input type="number" min={1} max={200} className="input w-24" value={s.maxThreadsPerDay} onChange={(e) => up("maxThreadsPerDay", +e.target.value)} />
          </Field>
          <Field label="Pause between threads (seconds)">
            <div className="flex items-center gap-2">
              <input type="number" min={3} className="input w-20" value={s.minDelaySec} onChange={(e) => up("minDelaySec", +e.target.value)} />
              <span className="text-muted">to</span>
              <input type="number" min={3} className="input w-20" value={s.maxDelaySec} onChange={(e) => up("maxDelaySec", +e.target.value)} />
            </div>
          </Field>
          <Field label="Browser">
            <select className="input" value={s.browserChannel} onChange={(e) => up("browserChannel", e.target.value as Settings["browserChannel"])}>
              <option value="chrome">Google Chrome (installed)</option>
              <option value="chromium">Playwright Chromium</option>
            </select>
          </Field>
        </div>
        <Check label="Run the browser hidden (headless). Visible is safer and lets you see what it reads." checked={s.headless} onChange={(v) => up("headless", v)} />
      </Section>

      <div className="flex items-center gap-3">
        <button className="btn btn-primary" onClick={save} disabled={pending}>
          {pending ? "Saving…" : "Save settings"}
        </button>
        {msg && (
          <span className="text-sm" style={{ color: msg.ok ? "var(--good-text)" : "var(--critical)" }} role="status">
            {msg.ok ? "✓ " : "✕ "}
            {msg.text}
          </span>
        )}
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card space-y-4 p-5">
      <h2 className="font-medium">{title}</h2>
      {children}
    </section>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium">{label}</span>
      {hint && <span className="block text-xs text-muted">{hint}</span>}
      <div>{children}</div>
    </label>
  );
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" className="h-4 w-4 accent-[var(--accent)]" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}
