import { describe, expect, it } from 'vitest';

import {
  dayTotals,
  hourRange,
  monthWeeks,
  parseView,
  rowOf,
  rowSpan,
  shiftAnchor,
  viewRange,
} from '@/features/schedule/calendar';

describe('hourRange', () => {
  it('is 07–22 by default and widens for early or late sessions', () => {
    expect(hourRange([])).toEqual({ startHour: 7, endHour: 22 });
    expect(hourRange([{ startMin: 9 * 60, endMin: 10 * 60 }])).toEqual({
      startHour: 7,
      endHour: 22,
    });
    expect(hourRange([{ startMin: 6 * 60 + 30, endMin: 23 * 60 + 15 }])).toEqual({
      startHour: 6,
      endHour: 24,
    });
  });
});

describe('rows', () => {
  it('places a session by 15-minute rows from the first hour', () => {
    expect(rowOf(7 * 60, 7)).toBe(1);
    expect(rowOf(18 * 60, 7)).toBe(45);
    expect(rowOf(18 * 60 + 30, 7)).toBe(47);
  });
  it('spans the duration, at least two rows', () => {
    expect(rowSpan(18 * 60, 19 * 60 + 30)).toBe(6);
    expect(rowSpan(18 * 60, 18 * 60 + 15)).toBe(2);
  });
});

describe('month grid', () => {
  it('covers December 2026 with Monday-first weeks', () => {
    const weeks = monthWeeks('2026-12-12');
    expect(weeks[0]![0]).toBe('2026-11-30');
    expect(weeks.at(-1)![6]).toBe('2027-01-03');
    expect(weeks).toHaveLength(5);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
  });
  it('uses six weeks when the month needs them', () => {
    expect(monthWeeks('2026-08-15')).toHaveLength(6);
  });
  it('knows what is on screen', () => {
    expect(viewRange('week', '2026-12-12')).toEqual({ from: '2026-12-07', to: '2026-12-13' });
    expect(viewRange('month', '2026-12-12')).toEqual({ from: '2026-11-30', to: '2027-01-03' });
  });
});

describe('shiftAnchor', () => {
  it('moves a week or a month, across the year end', () => {
    expect(shiftAnchor('week', '2026-12-12', 1)).toBe('2026-12-14');
    expect(shiftAnchor('week', '2026-12-12', -1)).toBe('2026-11-30');
    expect(shiftAnchor('month', '2026-12-12', 1)).toBe('2027-01-01');
    expect(shiftAnchor('month', '2026-01-20', -1)).toBe('2025-12-01');
  });
});

describe('dayTotals and parseView', () => {
  it('counts sessions and hours', () => {
    expect(dayTotals([])).toEqual({ count: 0, hours: 0 });
    expect(
      dayTotals([
        { startMin: 18 * 60, endMin: 19 * 60 + 30 },
        { startMin: 20 * 60, endMin: 21 * 60 },
      ]),
    ).toEqual({ count: 2, hours: 2.5 });
  });
  it('falls back to the week view', () => {
    expect(parseView('month')).toBe('month');
    expect(parseView('x')).toBe('week');
    expect(parseView(undefined)).toBe('week');
  });
});
