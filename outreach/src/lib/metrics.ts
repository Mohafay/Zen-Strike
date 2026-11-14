import type { Channel, Conversation } from "./schema";
import { effectiveMeeting } from "./meetings";
import { isExcluded, type Settings } from "./settings";
import { parseISODate, DAY, startOfDay } from "./dates";

/**
 * Funnel maths. Everything is cohort-based: a conversation belongs to the period of
 * its FIRST outbound message, and its replies/meetings count toward that cohort even
 * if they came later. That keeps every rate between 0 and 100%.
 */
export type Funnel = {
  contacted: number;
  replied: number;
  positive: number;
  meetings: number;
  shortlisted: number; // Upwork only
  won: number; // Upwork only
  replyRate: number;
  positiveRate: number; // of contacted
  positiveOfReplies: number;
  meetingRate: number; // of contacted
  meetingOfReplies: number;
  shortlistRate: number;
  winRate: number;
};

type Row = Pick<
  Conversation,
  | "channel"
  | "initiatedBy"
  | "firstOutboundAt"
  | "replied"
  | "label"
  | "meetingAuto"
  | "meetingOverride"
  | "excluded"
  | "personName"
  | "company"
  | "jobTitle"
  | "headline"
  | "proposalStatus"
>;

export const isCountable = (c: Row, s: Settings) => {
  if (c.initiatedBy !== "me" || !c.firstOutboundAt || c.excluded) return false;
  const start = parseISODate(s.startDate);
  if (start && c.firstOutboundAt < start.getTime()) return false;
  return !isExcluded(c, s.exclusions);
};

export const isShortlisted = (c: Row) =>
  c.channel === "upwork" && ["interviewing", "offer", "hired"].includes(c.proposalStatus ?? "");
/** A real reply: any inbound message except auto-replies/spam. An Upwork proposal in
 * "interviewing" or later also means the client replied, even if the room wasn't read yet. */
export const isReplied = (c: Row) => (c.replied || isShortlisted(c)) && c.label !== "auto_reply";
export const isMeeting = (c: Row) => effectiveMeeting(c);
/** A held meeting implies interest even if nobody labelled the reply. */
export const isPositive = (c: Row) => isReplied(c) && (c.label === "positive" || isMeeting(c));
export const isWon = (c: Row) => c.channel === "upwork" && c.proposalStatus === "hired";

const rate = (n: number, d: number) => (d > 0 ? n / d : 0);

export function funnelOf(rows: Row[]): Funnel {
  let contacted = 0,
    replied = 0,
    positive = 0,
    meetings = 0,
    shortlisted = 0,
    won = 0;
  for (const c of rows) {
    contacted++;
    if (isReplied(c)) replied++;
    if (isPositive(c)) positive++;
    if (isMeeting(c)) meetings++;
    if (isShortlisted(c)) shortlisted++;
    if (isWon(c)) won++;
  }
  return {
    contacted,
    replied,
    positive,
    meetings,
    shortlisted,
    won,
    replyRate: rate(replied, contacted),
    positiveRate: rate(positive, contacted),
    positiveOfReplies: rate(positive, replied),
    meetingRate: rate(meetings, contacted),
    meetingOfReplies: rate(meetings, replied),
    shortlistRate: rate(shortlisted, contacted),
    winRate: rate(won, contacted),
  };
}

export function inRange<T extends Row>(rows: T[], s: Settings, from: number, to: number, channel?: Channel) {
  return rows.filter(
    (c) =>
      isCountable(c, s) &&
      (!channel || c.channel === channel) &&
      (c.firstOutboundAt as number) >= from &&
      (c.firstOutboundAt as number) < to,
  );
}

export type TrendPoint = {
  bucket: string; // label
  start: number;
  linkedin: Funnel;
  upwork: Funnel;
  all: Funnel;
};

export function bucketSize(from: number, to: number, rows: Row[]): "day" | "week" | "month" {
  const lo = from > 0 ? from : Math.min(...rows.map((r) => r.firstOutboundAt ?? Infinity), to);
  const span = (to - lo) / DAY;
  if (span <= 31) return "day";
  if (span <= 200) return "week";
  return "month";
}

function bucketStart(ms: number, size: "day" | "week" | "month") {
  const d = startOfDay(new Date(ms));
  if (size === "week") {
    const dow = (d.getDay() + 6) % 7; // Monday start
    d.setDate(d.getDate() - dow);
  } else if (size === "month") d.setDate(1);
  return d.getTime();
}

function nextBucket(ms: number, size: "day" | "week" | "month") {
  const d = new Date(ms);
  if (size === "day") d.setDate(d.getDate() + 1);
  else if (size === "week") d.setDate(d.getDate() + 7);
  else d.setMonth(d.getMonth() + 1);
  return d.getTime();
}

function bucketLabel(ms: number, size: "day" | "week" | "month") {
  const d = new Date(ms);
  if (size === "month") return d.toLocaleDateString("en-GB", { month: "short", year: "2-digit" });
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export function trend(rows: Row[], from: number, to: number): { size: string; points: TrendPoint[] } {
  if (!rows.length) return { size: "week", points: [] };
  const size = bucketSize(from, to, rows);
  const first = from > 0 ? from : Math.min(...rows.map((r) => r.firstOutboundAt as number));
  const groups = new Map<number, Row[]>();
  for (const r of rows) {
    const k = bucketStart(r.firstOutboundAt as number, size);
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(r);
  }
  const points: TrendPoint[] = [];
  for (let b = bucketStart(first, size); b < to; b = nextBucket(b, size)) {
    const g = groups.get(b) ?? [];
    points.push({
      bucket: bucketLabel(b, size),
      start: b,
      linkedin: funnelOf(g.filter((x) => x.channel === "linkedin")),
      upwork: funnelOf(g.filter((x) => x.channel === "upwork")),
      all: funnelOf(g),
    });
  }
  return { size, points };
}
