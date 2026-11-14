import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseDay, parseTimeOfDay } from "../src/sync/dates";
import { buildLinkedInMessages, companyFromHeadline } from "../src/sync/linkedin-parse";
import { detectMeeting } from "../src/lib/meetings";
import { funnelOf } from "../src/lib/metrics";

const NOW = new Date(2026, 10, 14, 12, 0); // Sat 14 Nov 2026

test("parseDay handles LinkedIn/Upwork date formats", () => {
  const iso = (d: Date | null) => d && `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  assert.equal(iso(parseDay("Today", NOW)), "2026-11-14");
  assert.equal(iso(parseDay("Yesterday", NOW)), "2026-11-13");
  assert.equal(iso(parseDay("Monday", NOW)), "2026-11-9");
  assert.equal(iso(parseDay("Sat", NOW)), "2026-11-7");
  assert.equal(iso(parseDay("Oct 28", NOW)), "2026-10-28");
  assert.equal(iso(parseDay("Dec 2", NOW)), "2025-12-2"); // future month -> last year
  assert.equal(iso(parseDay("Mar 4, 2025", NOW)), "2025-3-4");
  assert.equal(iso(parseDay("4 Mar 2025", NOW)), "2025-3-4");
  assert.equal(iso(parseDay("Submitted Nov 3, 2026", NOW)), "2026-11-3");
  assert.equal(iso(parseDay("3 days ago", NOW)), "2026-11-11");
  assert.equal(iso(parseDay("10:32 AM", NOW)), "2026-11-14");
  assert.equal(parseDay("gibberish", NOW), null);
  assert.equal(parseTimeOfDay("4:02 PM"), 16 * 60 + 2);
  assert.equal(parseTimeOfDay("12:10 AM"), 10);
});

test("meeting detection needs a link and a duration", () => {
  assert.ok(detectMeeting([{ sentAt: 1, body: "Join Zoom https://zoom.us/j/123 — 30 min" }]));
  assert.ok(detectMeeting([{ sentAt: 1, body: "Google Meet: meet.google.com/abc-defg-hij 10:00 – 10:30" }]));
  assert.equal(detectMeeting([{ sentAt: 1, body: "Here's my zoom: https://zoom.us/j/123" }]), null);
  assert.equal(detectMeeting([{ sentAt: 1, body: "Can we do 30 min next week?" }]), null);
});

test("company from headline", () => {
  assert.equal(companyFromHeadline("Founder & CEO at Brightpath Coaching · Coaching"), "Brightpath Coaching");
  assert.equal(companyFromHeadline("Coach"), null);
});

test("funnel maths", () => {
  const base = { channel: "linkedin" as const, initiatedBy: "me" as const, firstOutboundAt: 1, excluded: false, personName: null, company: null, jobTitle: null, headline: null, proposalStatus: null, meetingOverride: null };
  const f = funnelOf([
    { ...base, replied: false, label: null, meetingAuto: false },
    { ...base, replied: true, label: "auto_reply", meetingAuto: false },
    { ...base, replied: true, label: "neutral", meetingAuto: false },
    { ...base, replied: true, label: "positive", meetingAuto: true },
  ]);
  assert.equal(f.contacted, 4);
  assert.equal(f.replied, 2); // auto-reply doesn't count
  assert.equal(f.positive, 1);
  assert.equal(f.meetings, 1);
  assert.equal(f.meetingOfReplies, 0.5);
});

test("LinkedIn DOM extraction on a fixture thread", async () => {
  const { chromium } = await import("playwright");
  const { extractThread } = await import("../src/sync/linkedin");
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent(fs.readFileSync(path.join(import.meta.dirname, "fixtures", "linkedin-thread.html"), "utf8"));
  const raw = await extractThread(page).finally(() => browser.close());
  assert.equal(raw.name, "Jane Doe");
  assert.equal(raw.profileUrl, "https://www.linkedin.com/in/jane-doe-123/");
  const msgs = buildLinkedInMessages(raw.items, [], NOW);
  assert.deepEqual(msgs.map((m) => m.direction), ["out", "out", "in", "out"]);
  assert.equal(new Date(msgs[0].sentAt).getDate(), 28);
  assert.equal(new Date(msgs[2].sentAt).getHours(), 16);
  assert.ok(detectMeeting(msgs));
});

test("store: inbound-first threads are ignored and keep no text", async () => {
  process.env.DATABASE_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "zs-")), "t.db");
  const { upsertThread, findConversation } = await import("../src/lib/store");
  const r = upsertThread({ channel: "linkedin", externalId: "x1", messages: [{ direction: "in", sentAt: 1000, body: "pitch" }, { direction: "out", sentAt: 2000, body: "no thanks" }] });
  assert.equal(r.ignored, true);
  assert.equal(findConversation("linkedin", "x1")?.initiatedBy, "them");
  const r2 = upsertThread({ channel: "linkedin", externalId: "x2", messages: [{ direction: "out", sentAt: 1000, body: "hi" }, { direction: "in", sentAt: 5000, body: "hey" }] });
  const again = upsertThread({ channel: "linkedin", externalId: "x2", messages: [{ direction: "out", sentAt: 1000, body: "hi" }, { direction: "in", sentAt: 5000, body: "hey" }] });
  assert.equal(r2.messagesAdded, 2);
  assert.equal(again.messagesAdded, 0); // idempotent
  const c = findConversation("linkedin", "x2")!;
  assert.equal(c.replied, true);
  assert.equal(c.firstOutboundAt, 1000);
});

test("read-only guard aborts writes to LinkedIn but lets reads through", async () => {
  const cwd = process.cwd();
  process.chdir(fs.mkdtempSync(path.join(os.tmpdir(), "zs-guard-")));
  const { openBrowser, TSX_SHIM } = await import("../src/sync/browser");
  const blocked: string[] = [];
  const { ctx, page } = await openBrowser("linkedin", { browserChannel: "chromium", headless: true }, (m) => blocked.push(m));
  try {
    await page.evaluate(TSX_SHIM);
    await page.evaluate(async () => {
      const go = (url: string, init?: RequestInit) => fetch(url, { mode: "no-cors", ...init }).catch(() => null);
      await go("https://www.linkedin.com/voyager/api/voyagerMessagingDashMessengerMessages?action=createMessage", { method: "POST", body: "{}" });
      await go("https://www.linkedin.com/voyager/api/messaging/conversations/1", { method: "POST", body: '{"read":true}' });
      await go("https://www.linkedin.com/voyager/api/graphql?queryId=x"); // GET: allowed (fails on network here)
    });
  } finally {
    await ctx.close();
    process.chdir(cwd);
  }
  assert.equal(blocked.length, 2);
  assert.match(blocked[0], /createMessage/);
});
