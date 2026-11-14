import fs from "node:fs";
import path from "node:path";
import { chromium, type BrowserContext, type Page } from "playwright";
import type { Settings } from "@/lib/settings";

export type Source = "linkedin" | "upwork";

export const profileDir = (source: Source) => path.join(process.cwd(), ".browser-profiles", source);

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const between = (a: number, b: number) => a + Math.random() * (b - a);
/** A human-ish pause in seconds range. */
export const pause = (minS: number, maxS: number) => sleep(between(minS, maxS) * 1000);

const SITE: Record<Source, RegExp> = {
  linkedin: /(^|\.)linkedin\.com$/,
  upwork: /(^|\.)upwork\.com$/,
};

/** Requests that only report telemetry; harmless and blocking them can look odd. */
const TELEMETRY = /\/(li\/track|sensorCollect|tracking|tracker|beacon|log|logs|metrics|rum|collect|csp-report|realtime)\b/i;

/**
 * Read-only guard. Any request to the site that is not a GET (or a GraphQL *query*,
 * or telemetry) is aborted. This blocks sending messages, mark-as-read, archiving,
 * typing indicators and any other write, even if a click lands somewhere unexpected.
 */
async function installReadOnlyGuard(ctx: BrowserContext, source: Source, onBlock: (url: string) => void) {
  if (process.env.ZS_DISABLE_READONLY_GUARD === "1") return;
  await ctx.route("**/*", (route) => {
    const req = route.request();
    const method = req.method();
    let host = "";
    try {
      host = new URL(req.url()).hostname;
    } catch {
      /* ignore */
    }
    if (method === "GET" || method === "HEAD" || method === "OPTIONS" || !SITE[source].test(host)) return route.continue();
    if (TELEMETRY.test(req.url())) return route.continue();
    const body = req.postData() ?? "";
    const isQuery = /"query"\s*:\s*"\s*(query\b|\{)/.test(body) && !/\bmutation\b/i.test(body);
    const writeish = /action=|mutation|markAsRead|seen|typing|send|create|delete|update|archive|reaction/i.test(req.url() + body.slice(0, 2000));
    if (isQuery && !writeish) return route.continue();
    onBlock(`${method} ${req.url().slice(0, 140)}`);
    return route.abort();
  });
}

export async function openBrowser(source: Source, s: Pick<Settings, "browserChannel" | "headless">, log: (m: string) => void) {
  const dir = profileDir(source);
  fs.mkdirSync(dir, { recursive: true });
  let ctx: BrowserContext;
  try {
    ctx = await chromium.launchPersistentContext(dir, {
      channel: s.browserChannel === "chrome" ? "chrome" : undefined,
      headless: s.headless,
      viewport: { width: 1280, height: 860 },
    });
  } catch (e) {
    const m = e instanceof Error ? e.message : String(e);
    if (/ProcessSingleton|profile.*in use|already running/i.test(m))
      throw new Error(`The ${source} browser profile is already open (another sync or login window). Close it and retry.`);
    if (/chrome.*not found|executable doesn't exist|Chromium distribution 'chrome' is not found/i.test(m))
      throw new Error('Google Chrome was not found. Install Chrome, or set Browser to "Playwright Chromium" in Settings and run `npx playwright install chromium`.');
    throw e;
  }
  let blocked = 0;
  await installReadOnlyGuard(ctx, source, (u) => {
    blocked++;
    if (blocked <= 5) log(`read-only guard blocked: ${u}`);
  });
  await ctx.addInitScript(TSX_SHIM);
  const page = ctx.pages()[0] ?? (await ctx.newPage());
  return { ctx, page, blockedCount: () => blocked };
}

/** Save HTML + screenshot under data/debug so selectors can be checked against the live page. */
export async function snapshot(page: Page, name: string) {
  const dir = path.join(process.cwd(), "data", "debug");
  fs.mkdirSync(dir, { recursive: true });
  const base = path.join(dir, `${new Date().toISOString().replace(/[:.]/g, "-")}-${name}`);
  fs.writeFileSync(`${base}.html`, await page.content());
  await page.screenshot({ path: `${base}.png`, fullPage: false }).catch(() => {});
  return base;
}

/** tsx/esbuild wraps named functions in __name(); functions sent to the page need it defined. */
export const TSX_SHIM = "window.__name = window.__name || ((f) => f);";

export class NotLoggedInError extends Error {}
