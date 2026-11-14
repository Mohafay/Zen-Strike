/**
 * Usage: npm run sync [-- linkedin|upwork|all] [--debug] [--max=N]
 * Reads your own inboxes slowly through a logged-in browser profile. Never sends anything.
 */
import { and, eq, gte, sql } from "drizzle-orm";
import { getDb, schema } from "../src/lib/db";
import { getSettings } from "../src/lib/settings";
import { classifyPending } from "../src/lib/classify";
import { runningSync } from "../src/lib/runner";
import { startOfDay } from "../src/lib/dates";
import { syncLinkedIn } from "../src/sync/linkedin";
import { syncUpwork } from "../src/sync/upwork";
import { NotLoggedInError, sleep } from "../src/sync/browser";

const args = process.argv.slice(2);
const flag = (n: string) => args.find((a) => a.startsWith(`--${n}`));
const which = (args.find((a) => !a.startsWith("--")) ?? "all") as "linkedin" | "upwork" | "all";
const trigger = flag("trigger")?.split("=")[1] ?? "cli";
const debug = !!flag("debug");
const maxArg = Number(flag("max")?.split("=")[1] ?? 0);

const db = getDb();
const settings = getSettings();

function threadsToday(source: string) {
  const r = db
    .select({ n: sql<number>`coalesce(sum(${schema.syncRuns.threadsOpened}), 0)` })
    .from(schema.syncRuns)
    .where(and(eq(schema.syncRuns.source, source), gte(schema.syncRuns.startedAt, startOfDay(new Date()).getTime())))
    .get();
  return Number(r?.n ?? 0);
}

async function runSource(source: "linkedin" | "upwork") {
  const lines: string[] = [];
  const log = (m: string) => {
    const line = `[${new Date().toLocaleTimeString()}] ${source}: ${m}`;
    lines.push(line);
    console.log(line);
  };
  const run = db
    .insert(schema.syncRuns)
    .values({ source, trigger, status: "running", startedAt: Date.now() })
    .returning({ id: schema.syncRuns.id })
    .get();
  const finish = (patch: Partial<typeof schema.syncRuns.$inferInsert>) =>
    db.update(schema.syncRuns).set({ finishedAt: Date.now(), log: lines.join("\n").slice(-20000), ...patch }).where(eq(schema.syncRuns.id, run.id)).run();

  const remaining = settings.maxThreadsPerDay - threadsToday(source);
  const maxThreads = Math.min(settings.maxThreadsPerRun, remaining, maxArg || Infinity);
  if (maxThreads <= 0) {
    log(`daily limit of ${settings.maxThreadsPerDay} threads reached; skipping until tomorrow`);
    finish({ status: "skipped" });
    return;
  }
  try {
    const stats = source === "linkedin" ? await syncLinkedIn({ settings, log, debug, maxThreads }) : await syncUpwork({ settings, log, debug, maxThreads });
    log(`done: ${stats.threadsOpened} threads read, ${stats.messagesAdded} new messages`);
    finish({ status: "ok", ...stats });
  } catch (e) {
    // First line only, without terminal colour codes.
    const msg = (e instanceof Error ? e.message : String(e)).replace(/\u001b\[\d+m/g, "").split("\n")[0];
    log(`failed: ${msg}`);
    finish({ status: "error", error: msg });
    if (!(e instanceof NotLoggedInError)) console.error(e);
  }
}

async function main() {
  const other = runningSync();
  if (other) {
    console.log(`A ${other.source} sync is already running (started ${new Date(other.startedAt).toLocaleTimeString()}). Exiting.`);
    return;
  }
  if (flag("jitter") && settings.scheduleJitterMinutes > 0) {
    const ms = Math.random() * settings.scheduleJitterMinutes * 60_000;
    console.log(`waiting ${Math.round(ms / 60000)} min before starting`);
    await sleep(ms);
  }
  if ((which === "all" || which === "linkedin") && (settings.linkedinEnabled || which === "linkedin")) await runSource("linkedin");
  if ((which === "all" || which === "upwork") && (settings.upworkEnabled || which === "upwork")) await runSource("upwork");
  if (settings.autoClassify) {
    const r = await classifyPending((m) => console.log(`classify: ${m}`));
    console.log(`classify: ${r.labelled}/${r.pending} threads labelled`);
  }
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
