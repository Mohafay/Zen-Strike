/**
 * Opens a visible browser with the dedicated profile so you can sign in by hand.
 * Your password goes only to LinkedIn/Upwork; this app stores nothing but the
 * browser's own session cookies in .browser-profiles/.
 */
import { chromium } from "playwright";
import fs from "node:fs";
import { profileDir, type Source } from "../src/sync/browser";
import { getSettings } from "../src/lib/settings";

const source = process.argv[2] as Source;
if (source !== "linkedin" && source !== "upwork") {
  console.error("Usage: npm run login:linkedin  or  npm run login:upwork");
  process.exit(1);
}
const url = source === "linkedin" ? "https://www.linkedin.com/login" : "https://www.upwork.com/ab/account-security/login";
const s = getSettings();
const dir = profileDir(source);
fs.mkdirSync(dir, { recursive: true });

const ctx = await chromium.launchPersistentContext(dir, {
  channel: s.browserChannel === "chrome" ? "chrome" : undefined,
  headless: false,
  viewport: null,
});
const page = ctx.pages()[0] ?? (await ctx.newPage());
await page.goto(url);
console.log(`\nSign in to ${source} in the window that opened (tick "remember me").`);
console.log("When you can see your inbox, close the browser window. The session is kept for future syncs.\n");
await new Promise<void>((resolve) => ctx.on("close", () => resolve()));
console.log("Saved. You can now run a sync.");
process.exit(0);
