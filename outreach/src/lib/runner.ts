import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { and, desc, eq, gt } from "drizzle-orm";
import { getDb, schema } from "./db";

export type SyncSource = "linkedin" | "upwork" | "all";

/** A run older than this with status "running" is treated as crashed. */
const STALE_MS = 2 * 3600_000;

export function runningSync() {
  return getDb()
    .select()
    .from(schema.syncRuns)
    .where(and(eq(schema.syncRuns.status, "running"), gt(schema.syncRuns.startedAt, Date.now() - STALE_MS)))
    .get();
}

export function recentRuns(limit = 15) {
  return getDb().select().from(schema.syncRuns).orderBy(desc(schema.syncRuns.startedAt)).limit(limit).all();
}

/**
 * Starts the sync as a separate Node process (scripts/sync.ts) so Playwright never
 * runs inside the web server, and a crash can't take the dashboard down.
 */
export function startSync(source: SyncSource, trigger: "manual" | "cron", jitter = false) {
  const running = runningSync();
  if (running) return { started: false, reason: `A ${running.source} sync is already running.` };
  const cwd = process.cwd();
  const tsx = path.join(cwd, "node_modules", "tsx", "dist", "cli.mjs");
  const logDir = path.join(cwd, "data", "logs");
  fs.mkdirSync(logDir, { recursive: true });
  const out = fs.openSync(path.join(logDir, "sync.log"), "a");
  const args = [tsx, path.join(cwd, "scripts", "sync.ts"), source, `--trigger=${trigger}`];
  if (jitter) args.push("--jitter");
  const child = spawn(process.execPath, args, { cwd, detached: true, stdio: ["ignore", out, out], env: process.env });
  child.unref();
  return { started: true, reason: "" };
}
