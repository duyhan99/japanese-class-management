/** Month grid helpers shared by the schedule calendar and the date picker. Pure. */
import { addLocalDays, mondayOf, parseLocalDate, type LocalDate } from '@/lib/time';

/** First day of the month `direction` (-1 / +1) away from the month of `anchor`. */
export function shiftMonth(anchor: LocalDate, direction: -1 | 1): LocalDate {
  const { year, month } = parseLocalDate(anchor);
  const index = year * 12 + (month - 1) + direction;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}-01`;
}

/** The weeks (Monday first) that cover the month of `anchor`. */
export function monthWeeks(anchor: LocalDate): LocalDate[][] {
  const { year, month } = parseLocalDate(anchor);
  const first = `${year}-${String(month).padStart(2, '0')}-01`;
  const last = addLocalDays(shiftMonth(first, 1), -1);
  const weeks: LocalDate[][] = [];
  for (let monday = mondayOf(first); monday <= last; monday = addLocalDays(monday, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addLocalDays(monday, i)));
  }
  return weeks;
}
