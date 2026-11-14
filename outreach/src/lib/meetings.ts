/**
 * Meeting detection. A thread counts as a held meeting when one message carries a
 * Zoom or Google Meet link (or a LinkedIn/Upwork meeting card) AND a duration or
 * time range. Manual override on the row always wins.
 */
const LINK_RE =
  /(https?:\/\/)?([\w-]+\.)?zoom\.us\/(j|my|meeting)\/[\w?=.&-]+|(https?:\/\/)?meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}|\bzoom meeting\b|\bgoogle meet\b|\bmeet\.google\b/i;

const DURATION_RE =
  /\b\d{1,3}\s?(min|mins|minutes?)\b|\b\d(\.\d)?\s?(h|hr|hrs|hours?)\b|\b\d{1,2}(:\d{2})?\s?(am|pm)?\s?[-–—]\s?\d{1,2}(:\d{2})?\s?(am|pm)?\b|\bduration\b/i;

export type MeetingHit = { at: number; evidence: string };

export function detectMeeting(msgs: { sentAt: number; body: string }[]): MeetingHit | null {
  for (const m of msgs) {
    const link = m.body.match(LINK_RE);
    if (link && DURATION_RE.test(m.body)) {
      const i = Math.max(0, (link.index ?? 0) - 60);
      return { at: m.sentAt, evidence: m.body.slice(i, i + 200).replace(/\s+/g, " ").trim() };
    }
  }
  return null;
}

export function effectiveMeeting(c: { meetingAuto: boolean; meetingOverride: boolean | null }) {
  return c.meetingOverride ?? c.meetingAuto;
}
