# Zen Strike · Outreach funnel

A small local dashboard that tracks cold outreach across **LinkedIn** (including Sales Navigator messages, which land in the LinkedIn inbox) and **Upwork**: contacted, replied, positive, meetings, and how you compare with benchmarks.

Next.js 16 · SQLite (better-sqlite3 + Drizzle) · Tailwind 4 · Recharts · Playwright · Claude API.

## Read this before running the scrapers

**Both LinkedIn and Upwork prohibit automated access in their terms.** That covers reading your *own* inbox with a script.

- **LinkedIn** User Agreement, section 8.2 ("Don'ts"): you agree not to use "software, devices, scripts, robots or any other means or processes (including crawlers, browser plugins and add-ons…) to scrape the Services", or to use bots or other automated methods to access the Services. LinkedIn actively detects automation. The usual result is a warning or a temporary restriction that needs ID verification. Repeat cases can lead to a permanent ban. This applies to Sales Navigator accounts too.
- **Upwork** Terms of Use list using "robots, spiders, scrapers or other automated means" to access the site as a prohibited use. Upwork suspends freelancer accounts with little warning and appeals are slow. **Upwork is a revenue channel for you, so a suspension there costs more than one on LinkedIn.** If you can get an Upwork API key (see below), use that instead of the browser sync.

What this app does to keep the risk low (it reduces the risk but cannot remove it):

- It uses your real Chrome with a dedicated profile, in a visible window by default, and you log in by hand. It stores no passwords and adds no stealth or fingerprint tricks.
- It only reads. A built-in guard aborts any request that would write anything: sending messages, marking threads as read, typing indicators, archiving, and so on (see `src/sync/browser.ts`). A test covers this guard.
- It runs slowly: 6–15 s random pauses between threads, slow scrolling, at most 25 threads per run and 80 per day per site, and three scheduled runs a day with a random 0–20 min delay before each. Change these in Settings.
- It reads incrementally. A thread that hasn't changed since the last sync is not reopened.

Opening an unread thread in a normal browser marks it as read. The guard blocks the requests I could identify for that, but LinkedIn or Upwork may use one it doesn't catch. Expect that a thread the sync opens may show as read.

**You run it at your own risk.** If you get a restriction warning, turn the sync off in Settings and log replies by hand in the Conversations table instead.

## Setup

```bash
cd outreach
npm install
cp .env.example .env        # optional: add ANTHROPIC_API_KEY for reply labelling
npm run db:seed             # optional: demo data so the dashboard isn't empty
npm run dev                 # http://localhost:3100
```

The database is created automatically at `data/outreach.db`. Nothing in `data/` or `.browser-profiles/` is committed.

### Log in once per site

```bash
npm run login:linkedin
```

```bash
npm run login:upwork
```

A Chrome window opens. Sign in, tick "remember me", wait until you see your inbox, then close the window. The session cookies stay in `.browser-profiles/<site>/`. Repeat this whenever a sync reports "Not logged in".

These are separate profiles from your everyday Chrome. Chrome locks a profile while it's open, and recent Chrome versions block automation of the default profile.

### Then

1. Open **Settings**. Set your start date, add your display name(s) exactly as LinkedIn and Upwork show them (Upwork needs this to tell your messages apart from the client's), and add any exclusions.
2. Remove the demo data.
3. Run a first sync with snapshots so the selectors can be checked against the live pages:

```bash
npm run sync:linkedin -- --debug --max=3
```

```bash
npm run sync:upwork -- --debug --max=3
```

After that, press **Sync now** in the header, or let the schedule run while `npm run dev` / `npm start` is up.

## How the numbers work

- **Contacted:** LinkedIn conversations where *you* sent the first message, plus Upwork proposals you submitted (and Upwork rooms you opened yourself). Inbound-first conversations are kept only as a marker so they aren't reopened. Their text is never stored, and they never count.
- **Cohorts:** everything is dated by your **first message**. "Last 30 days" means people you first contacted in the last 30 days, and their replies and meetings count even if they came later. This keeps every rate between 0% and 100%.
- **Replied:** the prospect sent at least one message, unless the label is *auto-reply / spam*. For Upwork, a proposal in *interviewing*, *offer* or *hired* also counts as replied.
- **Positive:** labelled *positive*, or a meeting was held.
- **Meetings held:** a message contains a Zoom or Google Meet link **and** a duration or time range ("30 min", "10:00 – 10:30"), or you set it by hand. The Meeting column on every row has Auto / Held / Not held.
- **Upwork shortlist:** freelancers can't see client shortlists, so this counts *interviewing*, *offer* and *hired*. **Win** counts *hired*. You can correct the status on any row.
- **Benchmarks** are in `src/lib/benchmarks.ts`. LinkedIn's 1.3% meeting benchmark is per *connected* prospect. Here it's compared per prospect you messaged first, which is close but not identical.

## Reply labelling (Claude)

After each sync, threads with new replies are sent to the Claude API (`claude-opus-5-5`, low effort, structured output). Each thread gets one label: positive, neutral, negative, auto-reply/spam, or inbound pitch, plus a one-line reason. If the model declines a request, server-side fallback (`fallbacks: "default"`) retries it on a fallback model in the same call.

- Labels you set by hand are never overwritten. Clearing a label hands it back to Claude.
- Without `ANTHROPIC_API_KEY`, syncing still works and labels stay empty.
- Run it on its own with `npm run classify`.
- The thread text (your messages and theirs) is sent to Anthropic's API for labelling.

## Upwork API (preferred, if you can get it)

Upwork's official GraphQL API requires an approved API key (apply at upwork.com → Developers → API keys). Approval is reviewed case by case and isn't guaranteed for personal tooling. I haven't wired it in because the exact proposal and message fields need to be confirmed against a live key. Once you have one, the adapter replaces `src/sync/upwork.ts` behind the same `upsertThread()` call, and the dashboard doesn't change.

## When the scraper breaks

LinkedIn and Upwork change their markup. All LinkedIn selectors are in `SEL` at the top of `src/sync/linkedin.ts`. The Upwork reader matches on links and text patterns rather than class names, so it is less brittle but less precise. Run any sync with `--debug` to save HTML and screenshots to `data/debug/`, then compare them with the selectors. LinkedIn parsing is tested against a fixture in `tests/fixtures/`. **The Upwork reader has not been tested against the live site**, so check its first `--debug` run carefully.

The scrapers assume the site is in **English** (dates like "Yesterday", "Nov 3").

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` / `npm start` | Dashboard on port 3100, plus the sync schedule |
| `npm run sync` | Sync all enabled sources now (`linkedin` / `upwork` to pick one, `--debug`, `--max=N`) |
| `npm run login:linkedin` / `login:upwork` | Open the login window |
| `npm run classify` | Label pending replies with Claude |
| `npm run db:seed` | Load demo data (`-- --clear` removes it) |
| `npm test` | Unit tests: date parsing, meeting detection, funnel maths, LinkedIn extraction, read-only guard (needs `npx playwright install chromium` once) |

Sync logs go to `data/logs/sync.log`, and the last runs show on the Settings page.

## Later: Instantly

Cold email fits the same model: add an `email` channel and an adapter that pulls Instantly campaign analytics (sent, replies, positive) with its API key. The metrics and UI work per channel, so adding one is mostly the adapter.
