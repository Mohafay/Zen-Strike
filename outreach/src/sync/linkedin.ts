import type { Page } from "playwright";
import type { Settings } from "@/lib/settings";
import { findConversation, upsertThread } from "@/lib/store";
import { parseISODate } from "@/lib/dates";
import { openBrowser, pause, snapshot, NotLoggedInError, TSX_SHIM } from "./browser";
import { buildLinkedInMessages, companyFromHeadline, type RawLinkedInItem } from "./linkedin-parse";
import { parseDay } from "./dates";

/**
 * LinkedIn inbox reader. Selectors live here in one place: if LinkedIn changes its
 * markup, run `npm run sync:linkedin -- --debug`, open the saved HTML in data/debug
 * and adjust these.
 */
export const SEL = {
  list: ".msg-conversations-container__conversations-list",
  listItem: "li.msg-conversation-listitem, li.msg-conversations-container__convo-item",
  itemLink: ".msg-conversation-listitem__link, a[href*='/messaging/thread/']",
  itemName: ".msg-conversation-listitem__participant-names, .msg-conversation-card__participant-names",
  itemTime: "time.msg-conversation-listitem__time-stamp, .msg-conversation-card__time-stamp",
  itemSnippet: ".msg-conversation-card__message-snippet, .msg-conversation-card__message-snippet-body",
  itemUnread: ".msg-conversation-card__unread-count, .notification-badge--show",
  threadList: ".msg-s-message-list",
  threadContent: ".msg-s-message-list-content",
  heading: ".msg-s-message-list__time-heading",
  event: ".msg-s-message-list__event",
  senderName: ".msg-s-message-group__name, .msg-s-message-group__profile-link",
  groupTime: "time.msg-s-message-group__timestamp, .msg-s-message-group__timestamp",
  listItemMsg: ".msg-s-event-listitem",
  otherClass: "msg-s-event-listitem--other",
  body: ".msg-s-event-listitem__body, .msg-s-event__content",
  card: ".msg-s-event-listitem__event-card, .msg-event-card, .msg-s-event-listitem__attachment-item",
  headerName: ".msg-entity-lockup__entity-title, .msg-thread__link-to-profile .t-bold, h2.msg-overlay-bubble-header__title",
  headerInfo: ".msg-entity-lockup__entity-info, .msg-entity-lockup__subtitle, .msg-thread__headline",
  profileLink: "a.msg-thread__link-to-profile, .msg-entity-lockup a[href*='/in/'], a.msg-s-message-group__profile-link",
};

type ListEntry = { idx: number; name: string; stamp: string; snippet: string; unread: boolean; group: boolean };

type Ctx = { settings: Settings; log: (m: string) => void; debug: boolean; maxThreads: number };

export async function syncLinkedIn({ settings, log, debug, maxThreads }: Ctx) {
  const stats = { threadsOpened: 0, conversationsUpdated: 0, messagesAdded: 0 };
  const { ctx, page, blockedCount } = await openBrowser("linkedin", settings, log);
  try {
    await page.goto("https://www.linkedin.com/messaging/", { waitUntil: "domcontentloaded" });
    await pause(3, 6);
    if (/\/(login|authwall|checkpoint|uas\/login)/.test(page.url()) || (await page.locator("form.login__form, #session_key").count()))
      throw new NotLoggedInError("Not logged in to LinkedIn. Run `npm run login:linkedin` and sign in once.");
    if (/checkpoint|challenge/.test(page.url())) throw new Error("LinkedIn is showing a security check. Open the login window and complete it by hand.");

    const listReady = await page.waitForSelector(SEL.listItem, { timeout: 20000 }).catch(() => null);
    if (debug || !listReady) log(`snapshot: ${await snapshot(page, "linkedin-inbox")}`);
    if (!listReady) throw new Error("Could not find the conversation list. LinkedIn's markup may have changed; see the snapshot in data/debug.");

    const start = parseISODate(settings.startDate)?.getTime() ?? 0;
    const entries = await loadList(page, start, maxThreads * 3, log);
    log(`inbox: ${entries.length} conversations listed since ${settings.startDate}`);

    for (const e of entries) {
      if (stats.threadsOpened >= maxThreads) {
        log(`reached the per-run limit of ${maxThreads} threads; the rest will be read next time`);
        break;
      }
      if (e.group) continue; // group chats aren't outreach
      const fingerprint = `${e.name}|${e.stamp}|${e.snippet}`.slice(0, 500);

      await pause(settings.minDelaySec, settings.maxDelaySec);
      const item = page.locator(SEL.listItem).nth(e.idx);
      await item.scrollIntoViewIfNeeded().catch(() => {});
      const link = item.locator(SEL.itemLink).first();
      await ((await link.count()) ? link : item).click();
      await page.waitForSelector(SEL.event, { timeout: 15000 }).catch(() => null);
      await pause(1.5, 3);
      const m = page.url().match(/\/messaging\/thread\/([^/?#]+)/);
      if (!m) {
        log(`could not read thread id for ${e.name}; skipped`);
        continue;
      }
      const threadId = decodeURIComponent(m[1]);
      const existing = findConversation("linkedin", threadId);
      if (existing?.syncFingerprint === fingerprint) continue; // nothing new since last read (still counts as a click, not as a read)

      stats.threadsOpened++;
      const reachedStart = await scrollThreadToTop(page, start);
      const raw = await extractThread(page);
      if (debug && stats.threadsOpened <= 2) log(`snapshot: ${await snapshot(page, `linkedin-thread-${stats.threadsOpened}`)}`);
      const msgs = buildLinkedInMessages(raw.items, settings.myNames);
      if (!msgs.length) {
        log(`no messages parsed in thread with ${raw.name ?? e.name}; run with --debug to check selectors`);
        continue;
      }
      const res = upsertThread({
        channel: "linkedin",
        externalId: threadId,
        personName: raw.name ?? e.name,
        headline: raw.headline,
        company: companyFromHeadline(raw.headline),
        profileUrl: raw.profileUrl,
        threadUrl: `https://www.linkedin.com/messaging/thread/${encodeURIComponent(threadId)}/`,
        reachedThreadStart: reachedStart,
        fingerprint,
        messages: msgs,
      });
      stats.conversationsUpdated++;
      stats.messagesAdded += res.messagesAdded;
      log(`${res.ignored ? "ignored (inbound first)" : "read"}: ${raw.name ?? e.name} · ${msgs.length} msgs (+${res.messagesAdded})`);
    }
    if (blockedCount()) log(`read-only guard blocked ${blockedCount()} write request(s) in total`);
    return stats;
  } finally {
    await ctx.close();
  }
}

/** Scroll the conversation list slowly until it reaches the start date or enough entries. */
async function loadList(page: Page, startMs: number, cap: number, log: (m: string) => void): Promise<ListEntry[]> {
  let lastCount = 0;
  for (let i = 0; i < 25; i++) {
    const entries = await readList(page);
    const oldest = entries.at(-1);
    const oldestDay = oldest ? parseDay(oldest.stamp) : null;
    if (entries.length >= cap || (oldestDay && oldestDay.getTime() < startMs) || (i > 0 && entries.length === lastCount)) {
      return entries.filter((e) => {
        const d = parseDay(e.stamp);
        return !d || d.getTime() >= startMs;
      }).slice(0, cap);
    }
    lastCount = entries.length;
    await page.$eval(SEL.list, (el) => el.scrollBy({ top: 900, behavior: "smooth" })).catch(() => log("list scroll failed"));
    await pause(1.5, 3.5);
  }
  return readList(page);
}

export async function readList(page: Page): Promise<ListEntry[]> {
  await page.evaluate(TSX_SHIM);
  return page.$$eval(
    SEL.listItem,
    (els, s) =>
      els.map((el, idx) => {
        const txt = (q: string) => (el.querySelector(q)?.textContent ?? "").replace(/\s+/g, " ").trim();
        const name = txt(s.itemName);
        return {
          idx,
          name,
          stamp: txt(s.itemTime),
          snippet: txt(s.itemSnippet).slice(0, 200),
          unread: !!el.querySelector(s.itemUnread),
          group: /,| and \d+ others?/.test(name),
        };
      }),
    SEL,
  );
}

/** Scroll up inside the thread until no older messages load (or the start date is passed). */
async function scrollThreadToTop(page: Page, startMs: number): Promise<boolean> {
  let prev = -1;
  for (let i = 0; i < 12; i++) {
    const n = await page.locator(SEL.event).count();
    if (n === prev) return true;
    prev = n;
    const firstHeading = await page.locator(SEL.heading).first().textContent().catch(() => null);
    const d = parseDay(firstHeading ?? "");
    if (d && d.getTime() < startMs) return false;
    await page.$eval(SEL.threadList, (el) => el.scrollTo({ top: 0, behavior: "smooth" })).catch(() => {});
    await pause(1.5, 3);
  }
  return false;
}

export async function extractThread(page: Page) {
  await page.evaluate(TSX_SHIM);
  return page.evaluate((s) => {
    const clean = (t: string | null | undefined) => (t ?? "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
    const items: RawLinkedInItem[] = [];
    const root = document.querySelector(s.threadContent) ?? document.querySelector(s.threadList);
    const nodes = root ? Array.from(root.querySelectorAll(`${s.heading}, ${s.event}`)) : [];
    for (const n of nodes) {
      if (n.matches(s.heading)) {
        items.push({ kind: "heading", text: clean(n.textContent) });
        continue;
      }
      const sender = clean(n.querySelector(s.senderName)?.textContent) || null;
      const time = clean(n.querySelector(s.groupTime)?.textContent) || null;
      const lis = Array.from(n.querySelectorAll(s.listItemMsg));
      const parts = lis.length ? lis : [n];
      parts.forEach((p, i) => {
        const body = Array.from(p.querySelectorAll(`${s.body}, ${s.card}`))
          .map((b) => clean((b as HTMLElement).innerText))
          .filter(Boolean)
          .join("\n");
        items.push({
          kind: "msg",
          sender: i === 0 ? sender : null,
          time: i === 0 ? time : null,
          other: lis.length ? p.classList.contains(s.otherClass) : null,
          text: body,
        });
      });
    }
    const name = clean(document.querySelector(s.headerName)?.textContent) || null;
    const headline = clean(document.querySelector(s.headerInfo)?.textContent) || null;
    const href = (document.querySelector(s.profileLink) as HTMLAnchorElement | null)?.href ?? null;
    return { items, name, headline, profileUrl: href ? href.split("?")[0] : null };
  }, SEL);
}
