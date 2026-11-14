import { eq } from "drizzle-orm";
import { getDb, schema } from "./db";

export type Settings = {
  /** Only conversations whose first outbound message is on/after this date count (YYYY-MM-DD). */
  startDate: string;
  /** Cron expression (local time) for automatic syncs. Empty string disables the schedule. */
  syncCron: string;
  /** Random wait (minutes) before a scheduled sync starts, so runs don't fire at the exact same time daily. */
  scheduleJitterMinutes: number;
  linkedinEnabled: boolean;
  upworkEnabled: boolean;
  /** Most threads a single sync opens per source. */
  maxThreadsPerRun: number;
  /** Hard cap on threads opened per source per calendar day, across all runs. */
  maxThreadsPerDay: number;
  /** Pause between opening threads, in seconds (random in range). */
  minDelaySec: number;
  maxDelaySec: number;
  /** Your display names, used to tell your messages apart (required for Upwork, fallback for LinkedIn). */
  myNames: string[];
  /** Keywords: a conversation whose person, company or job title contains one is excluded. */
  exclusions: string[];
  /** Label new replies with Claude after each sync. */
  autoClassify: boolean;
  /** "chrome" uses your installed Google Chrome; "chromium" uses Playwright's bundled browser. */
  browserChannel: "chrome" | "chromium";
  headless: boolean;
};

export const DEFAULT_SETTINGS: Settings = {
  startDate: "2026-01-01",
  // 9:20, 13:50 and 18:35 local time: three light reads per day.
  syncCron: "20 9 * * *|50 13 * * *|35 18 * * *",
  scheduleJitterMinutes: 20,
  linkedinEnabled: true,
  upworkEnabled: true,
  maxThreadsPerRun: 25,
  maxThreadsPerDay: 80,
  minDelaySec: 6,
  maxDelaySec: 15,
  myNames: [],
  exclusions: [],
  autoClassify: true,
  browserChannel: "chrome",
  headless: false,
};

export function getSettings(): Settings {
  const rows = getDb().select().from(schema.settings).all();
  const out: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const r of rows) {
    if (r.key in DEFAULT_SETTINGS) {
      try {
        out[r.key] = JSON.parse(r.value);
      } catch {
        /* keep default */
      }
    }
  }
  return out as Settings;
}

export function saveSettings(patch: Partial<Settings>) {
  const db = getDb();
  for (const [key, value] of Object.entries(patch)) {
    if (!(key in DEFAULT_SETTINGS) || value === undefined) continue;
    const v = JSON.stringify(value);
    db.insert(schema.settings)
      .values({ key, value: v })
      .onConflictDoUpdate({ target: schema.settings.key, set: { value: v } })
      .run();
  }
}

export function getSetting<K extends keyof Settings>(key: K): Settings[K] {
  const row = getDb().select().from(schema.settings).where(eq(schema.settings.key, key)).get();
  if (!row) return DEFAULT_SETTINGS[key];
  try {
    return JSON.parse(row.value);
  } catch {
    return DEFAULT_SETTINGS[key];
  }
}

/** Cron field holds one or more expressions separated by "|". */
export function cronExpressions(s: Settings): string[] {
  return s.syncCron
    .split("|")
    .map((x) => x.trim())
    .filter(Boolean);
}

export function isExcluded(
  c: { personName: string | null; company: string | null; jobTitle: string | null; headline?: string | null },
  exclusions: string[],
): boolean {
  if (!exclusions.length) return false;
  const hay = [c.personName, c.company, c.jobTitle, c.headline].filter(Boolean).join(" \n ").toLowerCase();
  return exclusions.some((k) => k.trim() && hay.includes(k.trim().toLowerCase()));
}
