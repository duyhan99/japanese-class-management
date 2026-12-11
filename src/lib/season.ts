import { parseLocalDate, type LocalDate } from './time';

/** The four Vietnamese seasons; they theme the greeting banner (decoration only). */
export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

/**
 * Season on a business-time-zone date, by the Vietnamese calendar (the
 * lunar-calendar months, approximated by solar months): spring February–April
 * (Tết and the blossoms), summer May–July, autumn August–October, winter
 * November–January.
 */
export function seasonOf(date: LocalDate): Season {
  const { month } = parseLocalDate(date);
  if (month >= 2 && month <= 4) return 'spring';
  if (month >= 5 && month <= 7) return 'summer';
  if (month >= 8 && month <= 10) return 'autumn';
  return 'winter';
}
