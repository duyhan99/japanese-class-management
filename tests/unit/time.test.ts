import { describe, expect, it } from 'vitest';
import {
  BUSINESS_TZ,
  dayPeriod,
  weekdayJa,
  addLocalDays,
  daysBetween,
  isoWeekday,
  mondayOf,
  billingMonthOf,
  formatBillingMonth,
  formatDate,
  formatDateTime,
  formatLongDate,
  formatLocalDate,
  formatTime,
  parseLocalDate,
  parseLocalTime,
  todayLocalDate,
  toLocalDate,
  weekdayVi,
  zonedToInstant,
} from '../../src/lib/time';

// AC1.3: these tests are run under TZ=UTC and TZ=America/New_York
// (`npm run test:tz`, and in CI). Expected values must never change.

describe('time — machine time zone independence', () => {
  it('reports which TZ the process runs in (diagnostic)', () => {
    expect(BUSINESS_TZ).toBe('Asia/Ho_Chi_Minh');
  });

  it('formatDateTime renders an instant in Asia/Ho_Chi_Minh', () => {
    // 2026-12-05T07:36:00Z is 14:36 in Viet Nam.
    expect(formatDateTime('2026-12-05T07:36:00Z')).toBe('05/12/2026 14:36');
    expect(formatDateTime(new Date(Date.UTC(2026, 11, 5, 7, 36)))).toBe('05/12/2026 14:36');
    expect(formatDateTime(Date.UTC(2026, 11, 5, 7, 36))).toBe('05/12/2026 14:36');
  });

  it('crosses the local midnight correctly', () => {
    // 17:00Z is 00:00 next day in Viet Nam; 16:59Z is still the same day.
    expect(formatDateTime('2026-12-31T16:59:00Z')).toBe('31/12/2026 23:59');
    expect(formatDateTime('2026-12-31T17:00:00Z')).toBe('01/01/2027 00:00');
  });

  it('uses 24h time, never 24:00', () => {
    expect(formatTime('2026-06-01T17:00:00Z')).toBe('00:00');
    expect(formatTime('2026-06-01T11:00:00Z')).toBe('18:00');
  });

  it('formatDate is dd/MM/yyyy', () => {
    expect(formatDate('2027-03-09T01:00:00Z')).toBe('09/03/2027');
  });

  it('rejects invalid instants', () => {
    expect(() => formatDateTime('not a date')).toThrow(RangeError);
  });
});

describe('time — business calendar', () => {
  it('todayLocalDate uses business TZ', () => {
    expect(todayLocalDate('2026-12-05T16:59:59Z')).toBe('2026-12-05');
    expect(todayLocalDate('2026-12-05T17:00:00Z')).toBe('2026-12-06');
  });

  it('billing month is derived in business TZ (AC7.7)', () => {
    // 23:30 on 31/01 local time belongs to January.
    expect(billingMonthOf(zonedToInstant('2027-01-31', '23:30'))).toBe('2027-01');
    expect(billingMonthOf('2027-01-31T16:30:00Z')).toBe('2027-01');
    // 00:00 on 01/02 local time belongs to February, although it is still 31/01 in UTC.
    expect(billingMonthOf('2027-01-31T17:00:00Z')).toBe('2027-02');
  });

  it('zonedToInstant maps local wall time to UTC (AC5.2)', () => {
    expect(zonedToInstant('2026-12-07', '18:00').toISOString()).toBe('2026-12-07T11:00:00.000Z');
    expect(zonedToInstant('2026-12-07', '19:30').toISOString()).toBe('2026-12-07T12:30:00.000Z');
    expect(zonedToInstant('2026-12-07', '00:00:00').toISOString()).toBe('2026-12-06T17:00:00.000Z');
    expect(formatTime(zonedToInstant('2026-12-07', '18:00'))).toBe('18:00');
  });

  it('round-trips local date', () => {
    const instant = zonedToInstant('2028-02-29', '23:15');
    expect(toLocalDate(instant)).toBe('2028-02-29');
  });

  it('validates local dates and times', () => {
    expect(() => parseLocalDate('2026-02-30')).toThrow(RangeError);
    expect(() => parseLocalDate('05/12/2026')).toThrow(RangeError);
    expect(() => parseLocalTime('24:00')).toThrow(RangeError);
    expect(() => parseLocalTime('9:00')).toThrow(RangeError);
    expect(parseLocalTime('09:05')).toEqual({ hour: 9, minute: 5, second: 0 });
  });

  it('formats stored local dates and billing months without TZ conversion', () => {
    expect(formatLocalDate('2026-12-05')).toBe('05/12/2026');
    expect(formatBillingMonth('2026-12')).toBe('12/2026');
  });
});

describe('time — Vietnamese long dates', () => {
  it('names weekdays in Vietnamese', () => {
    expect(weekdayVi('2026-12-07')).toBe('Thứ Hai');
    expect(weekdayVi('2026-12-06')).toBe('Chủ Nhật');
    expect(weekdayVi('2026-12-05')).toBe('Thứ Bảy');
  });

  it('uses the business date, not the machine date', () => {
    // 2026-12-06T17:30Z is already Monday 07/12 00:30 in Viet Nam.
    expect(formatLongDate('2026-12-06T17:30:00Z')).toBe('Thứ Hai, 07/12/2026');
  });
});

describe('local calendar arithmetic (Phase 5)', () => {
  it('adds days across month and year ends and leap days', () => {
    expect(addLocalDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addLocalDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addLocalDays('2027-03-01', -1)).toBe('2027-02-28');
  });
  it('ISO weekday and Monday of the week', () => {
    expect(isoWeekday('2030-01-07')).toBe(1); // Monday
    expect(isoWeekday('2030-01-13')).toBe(7); // Sunday
    expect(mondayOf('2030-01-13')).toBe('2030-01-07');
    expect(mondayOf('2030-01-07')).toBe('2030-01-07');
    expect(mondayOf('2027-01-01')).toBe('2026-12-28');
  });
  it('days between two dates', () => {
    expect(daysBetween('2026-12-01', '2027-01-01')).toBe(31);
    expect(daysBetween('2027-01-01', '2026-12-31')).toBe(-1);
  });
});

describe('weekdayJa / dayPeriod (UI greeting)', () => {
  it('names the Japanese weekday of a local date', () => {
    expect(weekdayJa('2026-12-06')).toBe('日曜日');
    expect(weekdayJa('2026-12-07')).toBe('月曜日');
  });

  it('picks the part of the day in Viet Nam time, whatever the server zone', () => {
    expect(dayPeriod('2026-12-06T01:00:00Z')).toBe('morning'); // 08:00 ICT
    expect(dayPeriod('2026-12-06T04:00:00Z')).toBe('afternoon'); // 11:00 ICT
    expect(dayPeriod('2026-12-06T11:00:00Z')).toBe('evening'); // 18:00 ICT
    expect(dayPeriod('2026-12-05T20:30:00Z')).toBe('evening'); // 03:30 ICT
  });
});
