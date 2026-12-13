import { describe, expect, it } from 'vitest';

import { monthWeeks, shiftMonth } from '@/lib/calendar-grid';

describe('calendar grid', () => {
  it('moves to the first day of the neighbouring month, across the year end', () => {
    expect(shiftMonth('2026-12-13', 1)).toBe('2027-01-01');
    expect(shiftMonth('2027-01-31', -1)).toBe('2026-12-01');
    expect(shiftMonth('2026-03-05', -1)).toBe('2026-02-01');
  });

  it('covers a month with whole Monday-first weeks', () => {
    const weeks = monthWeeks('2026-12-13');
    expect(weeks).toHaveLength(5);
    expect(weeks[0]?.[0]).toBe('2026-11-30');
    expect(weeks[4]?.[6]).toBe('2027-01-03');
    expect(monthWeeks('2027-02-10')).toHaveLength(4);
  });
});
