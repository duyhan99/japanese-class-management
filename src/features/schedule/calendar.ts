/**
 * Teacher calendar (12-Dec-2026): week view with a time axis and a month view.
 * Pure helpers. Sessions never cross midnight and never overlap (OD-33), so a
 * session is a block at a row (15 minutes per row) of its day's column.
 */
import { addLocalDays, mondayOf, parseLocalDate, type LocalDate } from '@/lib/time';

export const CALENDAR_VIEWS = ['week', 'month'] as const;
export type CalendarView = (typeof CALENDAR_VIEWS)[number];

export const parseView = (input: string | undefined): CalendarView =>
  input === 'month' ? 'month' : 'week';

/** Minutes per grid row, and rows per hour. */
export const ROW_MINUTES = 15;
export const ROWS_PER_HOUR = 60 / ROW_MINUTES;
export const DEFAULT_START_HOUR = 7;
export const DEFAULT_END_HOUR = 22;

/** Hours shown on the axis: 07–22, widened to whole hours if a session falls outside. */
export function hourRange(spans: readonly { startMin: number; endMin: number }[]): {
  startHour: number;
  endHour: number;
} {
  let startHour = DEFAULT_START_HOUR;
  let endHour = DEFAULT_END_HOUR;
  for (const s of spans) {
    startHour = Math.min(startHour, Math.floor(s.startMin / 60));
    endHour = Math.max(endHour, Math.ceil(s.endMin / 60));
  }
  return { startHour: Math.max(0, startHour), endHour: Math.min(24, endHour) };
}

/** 1-based grid row of a time of day, counted from the first hour on the axis. */
export function rowOf(minutes: number, startHour: number): number {
  return Math.floor((minutes - startHour * 60) / ROW_MINUTES) + 1;
}

/** How many rows a session covers (at least 2, so a short one stays readable). */
export function rowSpan(startMin: number, endMin: number): number {
  return Math.max(2, Math.ceil((endMin - startMin) / ROW_MINUTES));
}

/** The weeks (Monday first) that cover the month of `anchor`. */
export function monthWeeks(anchor: LocalDate): LocalDate[][] {
  const { year, month } = parseLocalDate(anchor);
  const first = `${year}-${String(month).padStart(2, '0')}-01`;
  const next =
    month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`;
  const last = addLocalDays(next, -1);
  const weeks: LocalDate[][] = [];
  for (let monday = mondayOf(first); monday <= last; monday = addLocalDays(monday, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addLocalDays(monday, i)));
  }
  return weeks;
}

/** Previous / next page: a week, or the first day of the neighbouring month. */
export function shiftAnchor(view: CalendarView, anchor: LocalDate, direction: -1 | 1): LocalDate {
  if (view === 'week') return addLocalDays(mondayOf(anchor), direction * 7);
  const { year, month } = parseLocalDate(anchor);
  const index = year * 12 + (month - 1) + direction;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}-01`;
}

/** First and last day on screen for a view (the month view includes the spill-over days). */
export function viewRange(
  view: CalendarView,
  anchor: LocalDate,
): { from: LocalDate; to: LocalDate } {
  if (view === 'week') {
    const monday = mondayOf(anchor);
    return { from: monday, to: addLocalDays(monday, 6) };
  }
  const weeks = monthWeeks(anchor);
  return { from: weeks[0]![0]!, to: weeks[weeks.length - 1]![6]! };
}

/** "N buổi · X giờ" numbers for a day (cancelled sessions do not count). */
export function dayTotals(spans: readonly { startMin: number; endMin: number }[]): {
  count: number;
  hours: number;
} {
  const minutes = spans.reduce((n, s) => n + (s.endMin - s.startMin), 0);
  return { count: spans.length, hours: Math.round((minutes / 60) * 10) / 10 };
}
