import { addLocalDays, daysBetween, isLocalTimeString } from '@/lib/time';

/** Weekly slots and lesson sessions (Phase 5). Pure functions only. */

export const SESSION_STATUSES = ['scheduled', 'cancelled'] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];

/** ISO weekdays, Monday = 1. */
export const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;
export type Weekday = (typeof WEEKDAYS)[number];

export const MAX_SESSION_HOURS = 12;
/** Longest generation / bulk-cancel range accepted by the database (days). */
export const MAX_RANGE_DAYS = 366;
export const MAX_TOPIC_LENGTH = 200;
export const MAX_REASON_LENGTH = 500;

/** Minutes since midnight of `HH:mm`, or null when invalid. */
export function minutesOf(time: string): number | null {
  if (!isLocalTimeString(time)) return null;
  const [h, m] = time.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

export type TimeRangeError = 'start' | 'end' | 'order' | 'tooLong';

/** Same-day local time range: end after start, at most 12 h (AC5.3, BR-SCH-11). */
export function checkTimeRange(start: string, end: string): TimeRangeError | null {
  const s = minutesOf(start);
  const e = minutesOf(end);
  if (s === null) return 'start';
  if (e === null) return 'end';
  if (e <= s) return 'order';
  if (e - s > MAX_SESSION_HOURS * 60) return 'tooLong';
  return null;
}

/** A generation / cancel date range the database accepts. */
export function rangeOk(from: string, to: string): boolean {
  const d = daysBetween(from, to);
  return d >= 0 && d <= MAX_RANGE_DAYS;
}

/** How a session reads in lists: cancelled, already held, or coming up. */
export type SessionState = 'cancelled' | 'done' | 'upcoming';

export function sessionState(
  s: { status: SessionStatus; endAt: string },
  now: number,
): SessionState {
  if (s.status === 'cancelled') return 'cancelled';
  return Date.parse(s.endAt) <= now ? 'done' : 'upcoming';
}

/** Groups items by a key in first-seen order (items already sorted by time). */
export function groupBy<T>(items: readonly T[], key: (t: T) => string): [string, T[]][] {
  const out = new Map<string, T[]>();
  for (const it of items) {
    const k = key(it);
    const list = out.get(k);
    if (list) list.push(it);
    else out.set(k, [it]);
  }
  return [...out.entries()];
}

export type GenerateResult = 'created' | 'exists' | 'conflict';

/** Counts per result for the generation preview / summary. */
export function countResults(rows: readonly { result: GenerateResult }[]) {
  const c = { created: 0, exists: 0, conflict: 0 };
  for (const r of rows) c[r.result] += 1;
  return c;
}

/** Trimmed, single-spaced optional text; '' → null; too long → 'invalid'. */
export function cleanText(raw: string, max: number): string | null | 'invalid' {
  const t = raw.trim().replace(/\s+/g, ' ');
  if (t === '') return null;
  return t.length > max ? 'invalid' : t;
}

/**
 * Default range for generating sessions: from today (or the later class start)
 * to the class end date when it is within MAX_RANGE_DAYS, else four weeks.
 */
export function defaultGenerateRange(
  today: string,
  startDate: string | null,
  endDate: string | null,
): { from: string; to: string } {
  const from = startDate && startDate > today ? startDate : today;
  const to =
    endDate && endDate >= from && daysBetween(from, endDate) <= MAX_RANGE_DAYS
      ? endDate
      : addLocalDays(from, 27);
  return { from, to };
}

/** OD-39: the "join online" button shows from this many minutes before a session. */
export const JOIN_EARLY_MINUTES = 15;

/**
 * True while a scheduled session can be joined online: from
 * JOIN_EARLY_MINUTES before its start until its end (OD-39).
 */
export function canJoinOnline(
  s: { startAt: string; endAt: string; status: SessionStatus },
  nowMs: number,
): boolean {
  if (s.status !== 'scheduled') return false;
  const start = Date.parse(s.startAt);
  const end = Date.parse(s.endAt);
  if (Number.isNaN(start) || Number.isNaN(end)) return false;
  return nowMs >= start - JOIN_EARLY_MINUTES * 60_000 && nowMs < end;
}

export type ClassProgress = { done: number; total: number };

/**
 * Progress of each class from its sessions (student home): `total` counts the
 * sessions that are not cancelled, `done` those that already ended. Cancelled
 * sessions count for neither (OD-24 changes no money; here it only keeps the bar honest).
 */
export function classProgress(
  sessions: { classId: string; status: SessionStatus; endAt: string }[],
  nowMs: number,
): Map<string, ClassProgress> {
  const out = new Map<string, ClassProgress>();
  for (const s of sessions) {
    if (s.status !== 'scheduled') continue;
    const end = Date.parse(s.endAt);
    if (Number.isNaN(end)) continue;
    const p = out.get(s.classId) ?? { done: 0, total: 0 };
    p.total += 1;
    if (end <= nowMs) p.done += 1;
    out.set(s.classId, p);
  }
  return out;
}
