import type { Page } from "playwright";
import type { Settings } from "@/lib/settings";
import type { ProposalStatus } from "@/lib/schema";
import { findConversation, upsertThread, type ThreadMessage } from "@/lib/store";
import { getDb, schema } from "@/lib/db";
import { and, eq } from "drizzle-orm";
import { parseISODate } from "@/lib/dates";
import { openBrowser, pause, snapshot, NotLoggedInError, TSX_SHIM } from "./browser";
import { parseDay, parseTimeOfDay } from "./dates";

/**
 * Upwork reader: proposals list (active + archived) and message rooms.
 * Upwork's markup is less stable than LinkedIn's, so extraction is deliberately
 * generic (links + text patterns) rather than tied to class names. Run with --debug
 * the first time and check data/debug if counts look wrong.
 */
const URLS = {
  active: "https://www.upwork.com/nx/proposals/",
  archived: "https://www.upwork.com/nx/proposals/archived",
  rooms: "https://www.upwork.com/ab/messages/rooms/",
};

type RawProposal = { id: string; title: string; text: string; section: string };
type Ctx = { settings: Settings; log: (m: string) => void; debug: boolean; maxThreads: number };

export async function syncUpwork({ settings, log, debug, maxThreads }: Ctx) {
  const stats = { threadsOpened: 0, conversationsUpdated: 0, messagesAdded: 0, proposalsSeen: 0 };
  const { ctx, page, blockedCount } = await openBrowser("upwork", settings, log);
  const start = parseISODate(settings.startDate)?.getTime() ?? 0;
  try {
    // 1. Proposals
    for (const [kind, url] of [
      ["active", URLS.active],
      ["archived", URLS.archived],
    ] as const) {
      await page.goto(url, { waitUntil: "domcontentloaded" });
      await pause(4, 7);
      await assertLoggedIn(page);
      if (debug) log(`snapshot: ${await snapshot(page, `upwork-proposals-${kind}`)}`);
      for (let pageNo = 0; pageNo < 8; pageNo++) {
        const raw = await readProposals(page);
        if (!raw.length) {
          log(`no proposals found on ${kind} page${debug ? "" : " (run with --debug to save a snapshot)"}`);
          break;
        }
        let oldest = Infinity;
        for (const p of raw) {
          const at = parseDay(p.text.match(/(?:initiated|submitted|sent)\s+([A-Za-z]{3,9}\.? \d{1,2},? \d{4}|[A-Za-z]{3,9}\.? \d{1,2}|\d+ (?:days?|weeks?|months?) ago|yesterday|today)/i)?.[1])?.getTime();
          if (!at) continue;
          oldest = Math.min(oldest, at);
          if (at < start) continue;
          const status = proposalStatus(kind, p);
          if (!status) continue; // invitations etc.: client reached out first
          upsertThread({
            channel: "upwork",
            externalId: `proposal-${p.id}`,
            jobTitle: p.title,
            proposalStatus: status,
            proposalSubmittedAt: at,
            threadUrl: `https://www.upwork.com/nx/proposals/${p.id}`,
            messages: [],
          });
          stats.proposalsSeen++;
        }
        if (oldest < start) break;
        const next = page.locator("button:has-text('Next'), a:has-text('Next'), button:has-text('Load more')").first();
        if (!(await next.count()) || !(await next.isEnabled().catch(() => false))) break;
        await pause(settings.minDelaySec, settings.maxDelaySec);
        await next.click();
        await pause(3, 5);
      }
    }
    log(`proposals: ${stats.proposalsSeen} since ${settings.startDate}`);

    // 2. Message rooms
    await pause(settings.minDelaySec, settings.maxDelaySec);
    await page.goto(URLS.rooms, { waitUntil: "domcontentloaded" });
    await pause(4, 7);
    await assertLoggedIn(page);
    await page.waitForSelector("a[href*='/messages/rooms/room_']", { timeout: 20000 }).catch(() => null);
    if (debug) log(`snapshot: ${await snapshot(page, "upwork-rooms")}`);
    const rooms = await readRooms(page);
    log(`rooms: ${rooms.length} listed`);
    const proposals = getDb()
      .select({ id: schema.conversations.id, externalId: schema.conversations.externalId, jobTitle: schema.conversations.jobTitle })
      .from(schema.conversations)
      .where(and(eq(schema.conversations.channel, "upwork")))
      .all()
      .filter((p) => p.externalId.startsWith("proposal-") && p.jobTitle);

    for (const r of rooms) {
      if (stats.threadsOpened >= maxThreads) {
        log(`reached the per-run limit of ${maxThreads} rooms`);
        break;
      }
      const d = parseDay(r.stamp);
      if (d && d.getTime() < start) break; // rooms are sorted by recent activity
      const fingerprint = `${r.text}`.slice(0, 500);
      const matched = proposals.find((p) => titleMatch(p.jobTitle!, r.text));
      const externalId = matched?.externalId ?? `room-${r.id}`;
      if (findConversation("upwork", externalId)?.syncFingerprint === fingerprint) continue;

      await pause(settings.minDelaySec, settings.maxDelaySec);
      await page.locator(`a[href*='${r.id}']`).first().click();
      await pause(3, 5);
      stats.threadsOpened++;
      await scrollRoomToTop(page);
      const thread = await readRoom(page);
      if (debug && stats.threadsOpened <= 2) log(`snapshot: ${await snapshot(page, `upwork-room-${stats.threadsOpened}`)}`);
      const msgs = toMessages(thread.items, settings.myNames);
      if (!msgs.length) {
        log(`no messages parsed in room ${r.name}; check selectors with --debug`);
        continue;
      }
      if (!settings.myNames.length) log("warning: set your display name in Settings so your Upwork messages are recognised");
      const job = matched ? null : (proposals.find((p) => titleMatch(p.jobTitle!, thread.header))?.externalId ?? null);
      const res = upsertThread({
        channel: "upwork",
        externalId: job ?? externalId,
        personName: r.name || thread.name,
        threadUrl: page.url(),
        // A room for one of my proposals is always mine, whoever wrote first in the room.
        initiatedByMe: !!(matched || job),
        reachedThreadStart: true,
        fingerprint,
        messages: msgs,
      });
      stats.conversationsUpdated++;
      stats.messagesAdded += res.messagesAdded;
      log(`${res.ignored ? "ignored (client wrote first, no proposal)" : "read"}: ${r.name} · ${msgs.length} msgs (+${res.messagesAdded})`);
    }
    if (blockedCount()) log(`read-only guard blocked ${blockedCount()} write request(s) in total`);
    return stats;
  } finally {
    await ctx.close();
  }
}

async function assertLoggedIn(page: Page) {
  if (/\/ab\/account-security\/login|\/login/.test(page.url()))
    throw new NotLoggedInError("Not logged in to Upwork. Run `npm run login:upwork` and sign in once.");
  if (await page.locator("text=/verify you are human|Checking your browser/i").count())
    throw new Error("Upwork is showing a human check. Open the login window (npm run login:upwork), pass it by hand, then retry.");
}

function proposalStatus(kind: "active" | "archived", p: RawProposal): ProposalStatus | null {
  const t = `${p.section} ${p.text}`.toLowerCase();
  if (/invitation/.test(p.section.toLowerCase())) return null;
  if (/\bhired\b|contract (started|ended)|offer accepted/.test(t)) return "hired";
  if (/\boffer\b/.test(p.section.toLowerCase())) return "offer";
  if (/declined/.test(t)) return "declined";
  if (/withdrawn|withdrew/.test(t)) return "withdrawn";
  if (kind === "archived") return "closed";
  if (/active proposals|interview/.test(t)) return "interviewing";
  return "submitted";
}

export function titleMatch(jobTitle: string, text: string) {
  const n = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
  const t = n(jobTitle);
  return t.length >= 8 && n(text).includes(t.slice(0, 40));
}

export async function readProposals(page: Page): Promise<RawProposal[]> {
  await page.evaluate(TSX_SHIM);
  return page.evaluate(() => {
    const seen = new Set<string>();
    const out: RawProposal[] = [];
    const links = Array.from(document.querySelectorAll<HTMLAnchorElement>("a[href*='/proposals/']"));
    for (const a of links) {
      const id = a.href.match(/\/proposals\/(?:job\/)?~?(\d{6,})/)?.[1];
      if (!id || seen.has(id)) continue;
      seen.add(id);
      // Row = largest ancestor that still contains only this proposal link.
      let row: HTMLElement = a;
      while (row.parentElement && row.parentElement.querySelectorAll("a[href*='/proposals/']").length <= 1 && row.parentElement !== document.body) row = row.parentElement;
      // Section = nearest heading above the row.
      let section = "";
      let el: Element | null = row;
      while (el && !section) {
        let sib: Element | null = el.previousElementSibling;
        while (sib && !section) {
          const h = sib.matches("h1,h2,h3,h4") ? sib : sib.querySelector("h1,h2,h3,h4");
          if (h) section = h.textContent?.trim() ?? "";
          sib = sib.previousElementSibling;
        }
        el = el.parentElement;
      }
      out.push({ id, title: (a.textContent ?? "").trim(), text: (row.innerText ?? "").replace(/\s+/g, " ").trim().slice(0, 600), section });
    }
    return out;
  });
}

type RoomEntry = { id: string; name: string; stamp: string; text: string };

async function readRooms(page: Page): Promise<RoomEntry[]> {
  await page.evaluate(TSX_SHIM);
  return page.evaluate(() => {
    const seen = new Set<string>();
    return Array.from(document.querySelectorAll<HTMLAnchorElement>("a[href*='/messages/rooms/room_']"))
      .map((a) => {
        const id = a.href.match(/(room_[a-z0-9]+)/i)?.[1] ?? "";
        const lines = (a.innerText ?? "").split("\n").map((s) => s.trim()).filter(Boolean);
        const stamp = lines.find((l) => /^(\d{1,2}:\d{2}\s?(am|pm)?|yesterday|today|mon|tue|wed|thu|fri|sat|sun|[a-z]{3} \d{1,2}(, \d{4})?|\d{1,2}\/\d{1,2}\/\d{2,4})$/i.test(l)) ?? "";
        return { id, name: lines[0] ?? "", stamp, text: lines.join(" ").slice(0, 400) };
      })
      .filter((r) => r.id && !seen.has(r.id) && seen.add(r.id));
  });
}

async function scrollRoomToTop(page: Page) {
  let prev = -1;
  for (let i = 0; i < 10; i++) {
    const n = await page.locator("[data-test*='story'], [class*='story']").count();
    if (n === prev) return;
    prev = n;
    await page.evaluate(() => {
      const scrollers = Array.from(document.querySelectorAll<HTMLElement>("*")).filter((e) => e.scrollHeight > e.clientHeight + 50 && /auto|scroll/.test(getComputedStyle(e).overflowY));
      scrollers.sort((a, b) => b.scrollHeight - a.scrollHeight)[0]?.scrollTo({ top: 0, behavior: "smooth" });
    });
    await pause(1.5, 3);
  }
}

type RoomItem = { kind: "day"; text: string } | { kind: "msg"; sender: string | null; time: string | null; text: string };

async function readRoom(page: Page): Promise<{ items: RoomItem[]; header: string; name: string }> {
  await page.evaluate(TSX_SHIM);
  return page.evaluate(() => {
    const clean = (t: string | null | undefined) => (t ?? "").replace(/[ \t]+/g, " ").trim();
    const items: RoomItem[] = [];
    const nodes = Array.from(
      document.querySelectorAll("[data-test='story-day-divider'], .up-d-story-day-divider, [class*='day-divider'], [data-test='story-container'], [data-test*='story-item'], .up-d-story-item"),
    );
    for (const n of nodes) {
      if (/divider/.test(`${n.getAttribute("data-test")} ${n.className}`)) {
        items.push({ kind: "day", text: clean(n.textContent) });
        continue;
      }
      const sender = clean(n.querySelector("[data-test='story-header'] [data-test*='name'], .user-name, [class*='story-name'], [class*='sender']")?.textContent) || null;
      const time = clean(n.querySelector("[data-test*='time'], time, [class*='timestamp']")?.textContent) || null;
      const text = clean((n.querySelector("[data-test='story-message'], [data-test*='message-text'], [class*='story-message'], .up-d-story-content") as HTMLElement | null)?.innerText);
      if (text) items.push({ kind: "msg", sender, time, text });
    }
    const header = clean((document.querySelector("[data-test='room-header'], header, [class*='room-header']") as HTMLElement | null)?.innerText);
    const name = clean(document.querySelector("[data-test='room-header'] h2, [class*='room-header'] h2, h2")?.textContent);
    return { items, header, name };
  });
}

function toMessages(items: RoomItem[], myNames: string[], now = new Date()): ThreadMessage[] {
  const mine = myNames.map((n) => n.toLowerCase().trim()).filter(Boolean);
  let day: Date | null = null;
  let sender: string | null = null;
  let minutes = 0;
  const out: ThreadMessage[] = [];
  for (const it of items) {
    if (it.kind === "day") {
      day = parseDay(it.text, now) ?? day;
      continue;
    }
    if (it.sender) sender = it.sender;
    const tm = parseTimeOfDay(it.time);
    if (tm !== null) minutes = tm;
    if (!day) day = parseDay(it.time, now);
    if (!day) continue;
    const isMe = !!sender && mine.some((m) => sender!.toLowerCase().includes(m));
    out.push({ direction: isMe ? "out" : "in", senderName: sender, sentAt: day.getTime() + minutes * 60_000 + out.length * 10, body: it.text });
  }
  return out;
}
