/**
 * Business-time helpers (ADR-009, CBR-11).
 *
 * Every "today / this month / what time is it locally" decision in business
 * logic must go through this module. Instants are stored as `timestamptz`
 * (UTC); local calendar concepts (billing month, weekly slot, due date) are
 * plain `yyyy-MM-dd` / `HH:mm` strings interpreted in BUSINESS_TZ.
 *
 * Implemented with the built-in Intl API (no runtime dependency) so results
 * never depend on the machine's own time zone. Viet Nam has no DST today, but
 * nothing here assumes a fixed offset.
 */

export const BUSINESS_TZ = 'Asia/Ho_Chi_Minh' as const;

/** An instant: Date, epoch milliseconds or an ISO-8601 string with offset. */
export type Instant = Date | number | string;

/** Local calendar date `yyyy-MM-dd`. */
export type LocalDate = string;
/** Local wall-clock time `HH:mm` or `HH:mm:ss`. */
export type LocalTime = string;
/** Billing month `yyyy-MM`. */
export type BillingMonth = string;

const LOCAL_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const LOCAL_TIME_RE = /^(\d{2}):(\d{2})(?::(\d{2}))?$/;

interface ZonedParts {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number; // 0-23
  minute: number;
  second: number;
}

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function partsFormatter(timeZone: string): Intl.DateTimeFormat {
  let f = formatterCache.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
    formatterCache.set(timeZone, f);
  }
  return f;
}

/** Converts an Instant to a valid Date or throws. */
export function toDate(instant: Instant): Date {
  const d = instant instanceof Date ? new Date(instant.getTime()) : new Date(instant);
  if (Number.isNaN(d.getTime())) {
    throw new RangeError(`Invalid instant: ${String(instant)}`);
  }
  return d;
}

function zonedParts(instant: Instant, timeZone: string = BUSINESS_TZ): ZonedParts {
  const parts = partsFormatter(timeZone).formatToParts(toDate(instant));
  const get = (type: Intl.DateTimeFormatPartTypes): number => {
    const p = parts.find((x) => x.type === type);
    if (!p) throw new Error(`Missing ${type} part`);
    return Number(p.value);
  };
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: get('hour'),
    minute: get('minute'),
    second: get('second'),
  };
}

const pad2 = (n: number): string => String(n).padStart(2, '0');
const pad4 = (n: number): string => String(n).padStart(4, '0');

// ---------------------------------------------------------------------------
// Display (OD-26: dd/MM/yyyy, 24h HH:mm)
// ---------------------------------------------------------------------------

/** `dd/MM/yyyy` of the instant in BUSINESS_TZ. */
export function formatDate(instant: Instant): string {
  const p = zonedParts(instant);
  return `${pad2(p.day)}/${pad2(p.month)}/${pad4(p.year)}`;
}

/** `HH:mm` (24h) of the instant in BUSINESS_TZ. */
export function formatTime(instant: Instant): string {
  const p = zonedParts(instant);
  return `${pad2(p.hour)}:${pad2(p.minute)}`;
}

/** `dd/MM/yyyy HH:mm` of the instant in BUSINESS_TZ. */
export function formatDateTime(instant: Instant): string {
  return `${formatDate(instant)} ${formatTime(instant)}`;
}

/** Formats a stored local date (`yyyy-MM-dd`, e.g. a `date` column) as `dd/MM/yyyy`. No TZ conversion. */
export function formatLocalDate(localDate: LocalDate): string {
  const { year, month, day } = parseLocalDate(localDate);
  return `${pad2(day)}/${pad2(month)}/${pad4(year)}`;
}

/** Formats a billing month `yyyy-MM` as `MM/yyyy`. */
export function formatBillingMonth(month: BillingMonth): string {
  const m = /^(\d{4})-(\d{2})$/.exec(month);
  if (!m) throw new RangeError(`Invalid billing month: ${month}`);
  return `${m[2]}/${m[1]}`;
}

const VI_WEEKDAYS = [
  'Chủ Nhật',
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
] as const;

/** Vietnamese weekday of a local date (`yyyy-MM-dd`), e.g. "Thứ Hai". */
export function weekdayVi(localDate: LocalDate): string {
  const { year, month, day } = parseLocalDate(localDate);
  return VI_WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()] ?? '';
}

const JA_WEEKDAYS = ['日曜日', '月曜日', '火曜日', '水曜日', '木曜日', '金曜日', '土曜日'] as const;

/** Japanese weekday of a local date (`yyyy-MM-dd`), e.g. "月曜日" (decorative eyebrow). */
export function weekdayJa(localDate: LocalDate): string {
  const { year, month, day } = parseLocalDate(localDate);
  return JA_WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()] ?? '';
}

export type DayPeriod = 'morning' | 'afternoon' | 'evening';

/** Part of the day in BUSINESS_TZ for greetings: before 11:00, before 18:00, then evening. */
export function dayPeriod(now: Instant = Date.now()): DayPeriod {
  const { hour } = zonedParts(now);
  if (hour >= 4 && hour < 11) return 'morning';
  if (hour >= 11 && hour < 18) return 'afternoon';
  return 'evening';
}

/** Hour of the day (0–23) in BUSINESS_TZ, for greetings. */
export function localHour(now: Instant = Date.now()): number {
  return zonedParts(now).hour;
}

/** "Thứ Hai, 07/12/2026" for an instant in BUSINESS_TZ. */
export function formatLongDate(instant: Instant): string {
  const local = toLocalDate(instant);
  return `${weekdayVi(local)}, ${formatLocalDate(local)}`;
}

/** Today's long date in BUSINESS_TZ (keeps Date.now() out of React render code). */
export function todayLongDate(): string {
  return formatLongDate(Date.now());
}

// ---------------------------------------------------------------------------
// Business calendar
// ---------------------------------------------------------------------------

/** Local date (`yyyy-MM-dd`) of an instant in BUSINESS_TZ. */
export function toLocalDate(instant: Instant): LocalDate {
  const p = zonedParts(instant);
  return `${pad4(p.year)}-${pad2(p.month)}-${pad2(p.day)}`;
}

/** Today's local date in BUSINESS_TZ. `now` is injectable for tests. */
export function todayLocalDate(now: Instant = Date.now()): LocalDate {
  return toLocalDate(now);
}

/** Billing month (`yyyy-MM`) an instant belongs to, decided in BUSINESS_TZ (AC7.7). */
export function billingMonthOf(instant: Instant): BillingMonth {
  const p = zonedParts(instant);
  return `${pad4(p.year)}-${pad2(p.month)}`;
}

/** Current billing month in BUSINESS_TZ. */
export function currentBillingMonth(now: Instant = Date.now()): BillingMonth {
  return billingMonthOf(now);
}

export function parseLocalDate(localDate: LocalDate): { year: number; month: number; day: number } {
  const m = LOCAL_DATE_RE.exec(localDate);
  if (!m) throw new RangeError(`Invalid local date: ${localDate}`);
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  // Round-trip through UTC to reject 2026-02-30 etc.
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    throw new RangeError(`Invalid local date: ${localDate}`);
  }
  return { year, month, day };
}

export function parseLocalTime(localTime: LocalTime): {
  hour: number;
  minute: number;
  second: number;
} {
  const m = LOCAL_TIME_RE.exec(localTime);
  if (!m) throw new RangeError(`Invalid local time: ${localTime}`);
  const hour = Number(m[1]);
  const minute = Number(m[2]);
  const second = m[3] ? Number(m[3]) : 0;
  if (hour > 23 || minute > 59 || second > 59) {
    throw new RangeError(`Invalid local time: ${localTime}`);
  }
  return { hour, minute, second };
}

/** Offset (ms) of `timeZone` from UTC at the given UTC instant. */
function offsetMs(utcMs: number, timeZone: string): number {
  const p = zonedParts(utcMs, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(utcMs / 1000) * 1000;
}

/**
 * Converts a local wall-clock date + time in BUSINESS_TZ to a UTC instant
 * (e.g. weekly slot "Mon 18:00" on 2026-12-07 → 2026-12-07T11:00:00Z, AC5.2).
 */
export function zonedToInstant(
  localDate: LocalDate,
  localTime: LocalTime,
  timeZone: string = BUSINESS_TZ,
): Date {
  const { year, month, day } = parseLocalDate(localDate);
  const { hour, minute, second } = parseLocalTime(localTime);
  const wallAsUtc = Date.UTC(year, month - 1, day, hour, minute, second);
  // Two passes handle offset changes (DST) correctly for non-ambiguous times.
  let guess = wallAsUtc - offsetMs(wallAsUtc, timeZone);
  guess = wallAsUtc - offsetMs(guess, timeZone);
  return new Date(guess);
}

// ---------------------------------------------------------------------------
// Local calendar arithmetic (dates only, no time zone involved)
// ---------------------------------------------------------------------------

/** `localDate` plus `days` (may be negative), as `yyyy-MM-dd`. */
export function addLocalDays(localDate: LocalDate, days: number): LocalDate {
  const { year, month, day } = parseLocalDate(localDate);
  const d = new Date(Date.UTC(year, month - 1, day + days));
  return `${pad4(d.getUTCFullYear())}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

/** ISO weekday of a local date: Monday = 1 … Sunday = 7. */
export function isoWeekday(localDate: LocalDate): number {
  const { year, month, day } = parseLocalDate(localDate);
  const js = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return js === 0 ? 7 : js;
}

/** The Monday of the ISO week containing `localDate`. */
export function mondayOf(localDate: LocalDate): LocalDate {
  return addLocalDays(localDate, 1 - isoWeekday(localDate));
}

/** Whole days from `from` to `to` (to − from). */
export function daysBetween(from: LocalDate, to: LocalDate): number {
  const a = parseLocalDate(from);
  const b = parseLocalDate(to);
  return Math.round(
    (Date.UTC(b.year, b.month - 1, b.day) - Date.UTC(a.year, a.month - 1, a.day)) / 86_400_000,
  );
}

/** True for a valid `HH:mm` (seconds not accepted: form inputs send HH:mm). */
export function isLocalTimeString(input: string): boolean {
  if (!/^\d{2}:\d{2}$/.test(input)) return false;
  try {
    parseLocalTime(input);
    return true;
  } catch {
    return false;
  }
}

/** Current instant in epoch milliseconds (request time, for server components). */
export function nowMs(): number {
  return Date.now();
}
