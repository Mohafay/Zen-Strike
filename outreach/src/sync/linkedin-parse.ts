import type { ThreadMessage } from "@/lib/store";
import { parseDay, parseTimeOfDay } from "./dates";

/** What the in-page extractor returns, in DOM order (oldest first). */
export type RawLinkedInItem =
  | { kind: "heading"; text: string }
  | { kind: "msg"; sender: string | null; time: string | null; other: boolean | null; text: string };

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

/**
 * Turn raw DOM items into dated, directed messages. LinkedIn prints the sender and
 * time only on the first message of a group and the date only as a heading, so both
 * are carried forward.
 */
export function buildLinkedInMessages(items: RawLinkedInItem[], myNames: string[], now = new Date()): ThreadMessage[] {
  const mine = myNames.map(norm).filter(Boolean);
  let day: Date | null = null;
  let sender: string | null = null;
  let other: boolean | null = null;
  let minutes = 0;
  const out: ThreadMessage[] = [];
  for (const it of items) {
    if (it.kind === "heading") {
      day = parseDay(it.text, now) ?? day;
      minutes = 0;
      continue;
    }
    if (it.sender) sender = it.sender;
    if (it.other !== null) other = it.other;
    else if (it.sender) other = mine.length ? !mine.includes(norm(it.sender)) : other;
    const tm = parseTimeOfDay(it.time);
    if (tm !== null) minutes = tm;
    const body = it.text.trim();
    if (!body || !day) continue;
    out.push({
      direction: other === false ? "out" : "in",
      senderName: sender,
      sentAt: day.getTime() + minutes * 60_000,
      body,
    });
  }
  // Keep order stable for messages that share a minute.
  return out.map((m, i) => ({ ...m, sentAt: m.sentAt + (i % 60) * 10 }));
}

/** "Founder & CEO at Acme Inc · Coaching" -> "Acme Inc" */
export function companyFromHeadline(headline: string | null | undefined): string | null {
  if (!headline) return null;
  const m = headline.match(/\b(?:at|@)\s+([^|·,•\n]+)/i);
  return m ? m[1].trim().slice(0, 120) : null;
}
