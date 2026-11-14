import { eq } from "drizzle-orm";
import { getDb, schema } from "./db";
import type { Label, ProposalStatus } from "./schema";
import { upsertThread, type ThreadMessage } from "./store";
import { DAY } from "./dates";

/** Deterministic demo data so the dashboard has something to show before the first sync. */
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

const FIRST = ["Sarah", "James", "Priya", "Lucas", "Amara", "Daniel", "Chloé", "Omar", "Elena", "Tom", "Fatou", "Marcus", "Hannah", "Ravi", "Sofia", "Kwame", "Julia", "Ben", "Aisha", "Pierre"];
const LAST = ["Miller", "Okafor", "Sharma", "Dubois", "Nguyen", "Garcia", "Becker", "Diallo", "Rossi", "Clarke", "Haddad", "Kim", "Moreau", "Silva", "Novak"];
const COMPANIES = ["Brightpath Coaching", "Northwind Health", "Atlas Recruiting", "Lumen Clinics", "Peakform Fitness", "Harbor Legal", "Nimbus Staffing", "Verde Wellness", "Summit Advisory", "Keystone Dental", "Orbit Talent", "Bloom Therapy"];
const ROLES = ["Founder", "CEO", "Owner", "Head of Operations", "Managing Director", "COO"];
const JOBS = ["Build an AI agent to qualify inbound leads", "n8n automation for CRM + email follow-ups", "Make.com expert to automate onboarding", "AI chatbot for clinic appointment booking", "Automate invoice processing with OCR + GPT", "Zapier/Make cleanup and new workflows", "Voice AI receptionist for small business", "Scrape and enrich leads into HubSpot"];

const OPENERS = [
  "Hi {first}, I help {role}s like you cut admin time with AI automations. Noticed {company} is growing fast — open to a quick idea?",
  "Hey {first}, saw your post about scaling {company}. We build AI agents that handle lead follow-up 24/7. Worth a chat?",
];
const REPLIES: Record<Label, string[]> = {
  positive: ["Sounds interesting, what would that look like for us?", "Happy to chat. What's your availability next week?", "Yes, we've been looking into this. Send me some details."],
  neutral: ["Thanks for reaching out.", "What tools do you usually work with?", "Not a priority right now but keep me posted."],
  negative: ["Not interested, thanks.", "We already have an agency for this.", "Please remove me from your list."],
  auto_reply: ["I'm out of office until Monday with limited access to email.", "Thanks for your message! This is an automated response."],
  inbound_pitch: ["Thanks! Actually we help agencies like yours get 20 booked calls/month, open to a demo?", "Cool. By the way, do you need a white-label dev team?"],
};

function pick<T>(r: () => number, a: readonly T[]): T {
  return a[Math.floor(r() * a.length)];
}

export function clearSeed() {
  getDb().delete(schema.conversations).where(eq(schema.conversations.source, "seed")).run();
}

export function seedDemo(now = Date.now()) {
  clearSeed();
  const r = rng(42);
  let n = 0;

  const fill = (s: string, first: string, company: string, role: string) =>
    s.replace("{first}", first).replace("{company}", company).replace("{role}", role.toLowerCase());

  // LinkedIn: ~180 days, ~3 new conversations per weekday, rates near benchmark and slowly improving.
  for (let d = 180; d >= 0; d--) {
    const day = now - d * DAY;
    const dow = new Date(day).getDay();
    if (dow === 0 || dow === 6) continue;
    const count = 2 + Math.floor(r() * 3);
    for (let i = 0; i < count; i++) {
      const first = pick(r, FIRST);
      const last = pick(r, LAST);
      const company = pick(r, COMPANIES);
      const role = pick(r, ROLES);
      const sent = day + (9 + r() * 8) * 3600_000;
      const msgs: ThreadMessage[] = [{ direction: "out", sentAt: sent, body: fill(pick(r, OPENERS), first, company, role) }];
      const improve = (180 - d) / 180; // later cohorts do a bit better
      const replyP = 0.06 + improve * 0.05;
      let label: Label | null = null;
      if (r() < replyP) {
        const x = r();
        label = x < 0.38 ? "positive" : x < 0.6 ? "neutral" : x < 0.8 ? "negative" : x < 0.9 ? "auto_reply" : "inbound_pitch";
        const replyAt = sent + (0.2 + r() * 4) * DAY;
        if (replyAt < now) {
          msgs.push({ direction: "in", senderName: `${first} ${last}`, sentAt: replyAt, body: pick(r, REPLIES[label]) });
          if (label === "positive" && r() < 0.45) {
            const t = replyAt + 0.5 * DAY;
            if (t < now)
              msgs.push({
                direction: "out",
                sentAt: t,
                body: `Great! Booked: Discovery call — 30 min. Join Zoom: https://zoom.us/j/8${Math.floor(r() * 1e9)} . Talk soon ${first}.`,
              });
          }
        } else label = null;
      }
      const { id } = upsertThread({
        channel: "linkedin",
        externalId: `seed-li-${++n}`,
        personName: `${first} ${last}`,
        company,
        headline: `${role} at ${company}`,
        profileUrl: null,
        source: "seed",
        messages: msgs,
      });
      if (label) {
        getDb()
          .update(schema.conversations)
          .set({ label, labelSource: "ai", labelReason: "Demo data", labeledInboundCount: 1 })
          .where(eq(schema.conversations.id, id))
          .run();
      }
    }
  }

  // A few inbound-first threads that must be ignored by the funnel.
  for (let i = 0; i < 6; i++) {
    upsertThread({
      channel: "linkedin",
      externalId: `seed-li-inbound-${i}`,
      personName: `${pick(r, FIRST)} ${pick(r, LAST)}`,
      source: "seed",
      messages: [{ direction: "in", sentAt: now - (i * 9 + 3) * DAY, body: "Hi! We offer lead generation services..." }],
    });
  }

  // Upwork: ~1 proposal per weekday.
  for (let d = 150; d >= 0; d--) {
    const day = now - d * DAY;
    const dow = new Date(day).getDay();
    if (dow === 0 || dow === 6 || r() < 0.25) continue;
    const sent = day + (8 + r() * 10) * 3600_000;
    const client = `${pick(r, FIRST)} ${pick(r, LAST)}`;
    const x = r();
    let status: ProposalStatus = "submitted";
    const msgs: ThreadMessage[] = [];
    let label: Label | null = null;
    if (x < 0.2) {
      status = r() < 0.4 ? "hired" : r() < 0.5 ? "closed" : "interviewing";
      label = status === "closed" ? "neutral" : "positive";
      const at = sent + (0.3 + r() * 3) * DAY;
      if (at < now) {
        msgs.push({ direction: "in", senderName: client, sentAt: at, body: "Hi, thanks for your proposal. Can we hop on a quick call to discuss?" });
        if (status !== "closed" && r() < 0.7 && at + DAY < now)
          msgs.push({ direction: "out", sentAt: at + 0.4 * DAY, body: "Sure — sent an invite: Google Meet meet.google.com/abc-defg-hij, 10:00 – 10:30 tomorrow." });
      } else status = "submitted";
    } else if (x < 0.55) status = "closed";
    else if (x < 0.6) status = "withdrawn";
    else if (d > 30) status = "declined";
    const { id } = upsertThread({
      channel: "upwork",
      externalId: `seed-up-${++n}`,
      personName: client,
      jobTitle: pick(r, JOBS),
      proposalStatus: status,
      proposalSubmittedAt: sent,
      source: "seed",
      messages: msgs,
    });
    if (label && msgs.length) {
      getDb()
        .update(schema.conversations)
        .set({ label, labelSource: "ai", labelReason: "Demo data", labeledInboundCount: 1 })
        .where(eq(schema.conversations.id, id))
        .run();
    }
  }
  return n;
}
