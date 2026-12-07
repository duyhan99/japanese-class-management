import { parseLocalDate, type LocalDate } from './time';

/** Decoration season of the greeting banner. */
export type Season = 'sakura' | 'snow' | null;

/**
 * Which falling decoration the banner shows on a business-time-zone date:
 * cherry blossom in March–April, light snow in December–January, nothing
 * the rest of the year. Purely decorative.
 */
export function seasonOf(date: LocalDate): Season {
  const { month } = parseLocalDate(date);
  if (month === 3 || month === 4) return 'sakura';
  if (month === 12 || month === 1) return 'snow';
  return null;
}
