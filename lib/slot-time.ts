/**
 * Slot timing format used in the DB:
 *   "21 Jul 2026, 10:00-10:15 PM"
 *   "21 Jul 2026, 9:00-9:15 AM"
 */

const TIMING_RE =
  /^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4}),\s*(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})\s*(AM|PM)$/i;

const MONTHS: Record<string, number> = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

export type ParsedSlotTiming = {
  raw: string;
  /** Local calendar day key YYYY-MM-DD */
  dayKey: string;
  /** Display label e.g. "21 Jul 2026" */
  dayLabel: string;
  start: Date;
  end: Date;
  timeLabel: string;
};

function to24h(hour12: number, minute: number, ampm: string): {
  h: number;
  m: number;
} {
  let h = hour12 % 12;
  if (ampm.toUpperCase() === "PM") h += 12;
  return { h, m: minute };
}

export function parseSlotTiming(timing: string): ParsedSlotTiming | null {
  const m = timing.trim().match(TIMING_RE);
  if (!m) return null;

  const day = Number(m[1]);
  const mon = MONTHS[m[2].toLowerCase()];
  const year = Number(m[3]);
  if (mon == null || !day || !year) return null;

  const start12 = Number(m[4]);
  const startMin = Number(m[5]);
  const end12 = Number(m[6]);
  const endMin = Number(m[7]);
  const ampm = m[8];

  // Same AM/PM applies to both ends of the range (format: 10:00-10:15 PM)
  const s = to24h(start12, startMin, ampm);
  const e = to24h(end12, endMin, ampm);

  const start = new Date(year, mon, day, s.h, s.m, 0, 0);
  let end = new Date(year, mon, day, e.h, e.m, 0, 0);

  // Edge case: range crosses noon/midnight labels poorly — if end < start, add 12h once
  if (end.getTime() <= start.getTime()) {
    end = new Date(end.getTime() + 12 * 60 * 60 * 1000);
  }

  const dayKey = `${year}-${String(mon + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const dayLabel = `${day} ${m[2]} ${year}`;
  const timeLabel = `${m[4]}:${m[5]}-${m[6]}:${m[7]} ${ampm.toUpperCase()}`;

  return { raw: timing, dayKey, dayLabel, start, end, timeLabel };
}

export function dayKeyFromDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function formatDayKey(dayKey: string): string {
  const [y, mo, da] = dayKey.split("-").map(Number);
  if (!y || !mo || !da) return dayKey;
  const d = new Date(y, mo - 1, da);
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** Slot is open if now is within [start, end] (with small grace). */
export function isSlotOpenNow(
  parsed: ParsedSlotTiming,
  now: Date = new Date(),
  graceMs = 2 * 60 * 1000,
): boolean {
  const t = now.getTime();
  return t >= parsed.start.getTime() - graceMs && t <= parsed.end.getTime() + graceMs;
}

/** Upcoming later today or in the future (not yet ended). */
export function isSlotUpcoming(
  parsed: ParsedSlotTiming,
  now: Date = new Date(),
): boolean {
  return parsed.end.getTime() >= now.getTime();
}

export function compareSlotStart(
  a: ParsedSlotTiming | null,
  b: ParsedSlotTiming | null,
): number {
  if (!a && !b) return 0;
  if (!a) return 1;
  if (!b) return -1;
  return a.start.getTime() - b.start.getTime();
}
