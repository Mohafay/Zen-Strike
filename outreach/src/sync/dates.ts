/**
 * Parse the relative/short dates LinkedIn and Upwork print in English UIs:
 * "Today", "Yesterday", "Monday", "Mon", "Nov 3", "Nov 3, 2025", "3 Nov", "3 Nov 2025",
 * "11/03/2025", "3 days ago", "2 hours ago", and times like "10:32 AM" / "14:05".
 */
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

function midnight(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function parseDay(raw: string | null | undefined, now = new Date()): Date | null {
  if (!raw) return null;
  const t = raw.trim().toLowerCase().replace(/\s+/g, " ").replace(/^(initiated|submitted|sent|received|on)\s+/, "");
  const today = midnight(now);
  if (!t) return null;
  if (t === "today" || t === "now" || /^\d+\s?(m|min|mins|minutes?|h|hr|hrs|hours?) ago$/.test(t) || /^\d{1,2}:\d{2}\s?(am|pm)?$/.test(t)) return today;
  if (t === "yesterday") return new Date(today.getTime() - 86_400_000);
  let m = t.match(/^(\d+)\s?(d|days?) ago$/);
  if (m) return new Date(today.getTime() - +m[1] * 86_400_000);
  m = t.match(/^(\d+)\s?(w|wks?|weeks?) ago$/);
  if (m) return new Date(today.getTime() - +m[1] * 7 * 86_400_000);
  m = t.match(/^(\d+)\s?(mo|months?) ago$/);
  if (m) return new Date(today.getFullYear(), today.getMonth() - +m[1], today.getDate());
  const di = DAYS.findIndex((d) => t === d || t.startsWith(d) && /^[a-z]+$/.test(t));
  if (di >= 0) {
    const back = (today.getDay() - di + 7) % 7 || 7; // a weekday name is never today
    return new Date(today.getTime() - back * 86_400_000);
  }
  // "nov 3", "nov 3, 2025", "november 3 2025"
  m = t.match(/^([a-z]{3})[a-z]*\.? (\d{1,2})(?:,? (\d{4}))?$/);
  if (m && MONTHS.includes(m[1])) return withYear(+(m[3] ?? 0), MONTHS.indexOf(m[1]), +m[2], today);
  // "3 nov", "3 nov 2025"
  m = t.match(/^(\d{1,2}) ([a-z]{3})[a-z]*\.?(?:,? (\d{4}))?$/);
  if (m && MONTHS.includes(m[2])) return withYear(+(m[3] ?? 0), MONTHS.indexOf(m[2]), +m[1], today);
  // "11/03/2025" (US order) or "2025-11-03"
  m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (m) return new Date(+m[3] < 100 ? 2000 + +m[3] : +m[3], +m[1] - 1, +m[2]);
  m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  return null;
}

function withYear(year: number, month: number, day: number, today: Date) {
  if (year) return new Date(year, month, day);
  const d = new Date(today.getFullYear(), month, day);
  if (d.getTime() > today.getTime()) d.setFullYear(d.getFullYear() - 1);
  return d;
}

/** Minutes after midnight for "10:32 AM" / "2:05 pm" / "14:05"; null if not a time. */
export function parseTimeOfDay(raw: string | null | undefined): number | null {
  const m = raw?.trim().match(/(\d{1,2}):(\d{2})\s?(am|pm|AM|PM)?/);
  if (!m) return null;
  let h = +m[1];
  const ap = m[3]?.toLowerCase();
  if (ap === "pm" && h < 12) h += 12;
  if (ap === "am" && h === 12) h = 0;
  return h * 60 + +m[2];
}
