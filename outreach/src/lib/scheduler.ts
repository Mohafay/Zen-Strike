import cron, { type ScheduledTask } from "node-cron";
import { cronExpressions, getSettings } from "./settings";
import { startSync } from "./runner";

const g = globalThis as unknown as { __zsTasks?: ScheduledTask[] };

/** (Re)register the cron jobs from settings. Called at server start and after settings change. */
export function reschedule() {
  for (const t of g.__zsTasks ?? []) t.stop();
  g.__zsTasks = [];
  const s = getSettings();
  for (const expr of cronExpressions(s)) {
    if (!cron.validate(expr)) {
      console.warn(`[scheduler] invalid cron expression ignored: ${expr}`);
      continue;
    }
    g.__zsTasks.push(
      cron.schedule(expr, () => {
        const r = startSync("all", "cron", true);
        console.log(`[scheduler] ${expr}: ${r.started ? "sync started" : r.reason}`);
      }),
    );
  }
  console.log(`[scheduler] ${g.__zsTasks.length} schedule(s) active`);
}
