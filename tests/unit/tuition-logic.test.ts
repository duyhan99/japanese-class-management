import { describe, expect, it } from 'vitest';

import {
  addMonths,
  cleanText,
  isJustRecorded,
  isMonth,
  isOutstanding,
  monthAllowed,
  monthsBetween,
  parseAmount,
  totals,
  tuitionStatus,
} from '@/features/tuition/logic';

const base = {
  isWaived: false,
  amountDue: 1_200_000n,
  hasPayment: false,
  billingMonth: '2027-01-01',
  dueDate: '2027-01-10',
};

describe('tuitionStatus (BR-FEE-14 without Partial, AC7.4)', () => {
  it('waived wins over everything', () => {
    expect(tuitionStatus({ ...base, isWaived: true, hasPayment: true }, '2027-02-01')).toBe(
      'waived',
    );
  });
  it('paid with a valid payment, or when nothing is due', () => {
    expect(tuitionStatus({ ...base, hasPayment: true }, '2027-03-01')).toBe('paid');
    expect(tuitionStatus({ ...base, amountDue: 0n }, '2027-03-01')).toBe('paid');
  });
  it('upcoming before the month starts', () => {
    expect(tuitionStatus(base, '2026-12-31')).toBe('upcoming');
    expect(tuitionStatus(base, '2027-01-01')).toBe('unpaid');
  });
  it('unpaid up to and on the due date, overdue the day after', () => {
    expect(tuitionStatus(base, '2027-01-10')).toBe('unpaid');
    expect(tuitionStatus(base, '2027-01-11')).toBe('overdue');
  });
  it('never overdue without a due date', () => {
    expect(tuitionStatus({ ...base, dueDate: null }, '2028-01-01')).toBe('unpaid');
  });
  it('outstanding = unpaid or overdue', () => {
    expect(isOutstanding('unpaid')).toBe(true);
    expect(isOutstanding('overdue')).toBe(true);
    expect(isOutstanding('upcoming')).toBe(false);
    expect(isOutstanding('paid')).toBe(false);
    expect(isOutstanding('waived')).toBe(false);
  });
});

describe('months', () => {
  it('validates yyyy-MM', () => {
    expect(isMonth('2027-01')).toBe(true);
    expect(isMonth('2027-13')).toBe(false);
    expect(isMonth('2027-1')).toBe(false);
  });
  it('adds months across years', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2027-01', -1)).toBe('2026-12');
    expect(addMonths('2027-01', 25)).toBe('2029-02');
  });
  it('allows up to 12 months ahead', () => {
    expect(monthsBetween('2026-12', '2027-12')).toBe(12);
    expect(monthAllowed('2027-12', '2026-12')).toBe(true);
    expect(monthAllowed('2028-01', '2026-12')).toBe(false);
    expect(monthAllowed('2020-05', '2026-12')).toBe(true);
    expect(monthAllowed('1999-12', '2026-12')).toBe(false);
  });
});

describe('parseAmount', () => {
  it('reads formatted đồng', () => {
    expect(parseAmount('1.200.000')).toBe(1_200_000n);
    expect(parseAmount('1200000 ₫')).toBe(1_200_000n);
    expect(parseAmount('0')).toBe(0n);
    expect(parseAmount('  ')).toBeNull();
  });
  it('rejects negatives, decimals and amounts above the limit', () => {
    expect(parseAmount('-5')).toBe('invalid');
    expect(parseAmount('12,5')).toBe('invalid');
    expect(parseAmount('1000000001')).toBe('invalid');
    expect(parseAmount('1000000000')).toBe(1_000_000_000n);
  });
});

describe('cleanText / totals', () => {
  it('cleans reasons', () => {
    expect(cleanText('  nghỉ   giữa tháng ', 500)).toBe('nghỉ giữa tháng');
    expect(cleanText('', 500)).toBeNull();
    expect(cleanText('x'.repeat(501), 500)).toBe('invalid');
  });
  it('sums due, paid and outstanding (waived excluded)', () => {
    expect(
      totals([
        { status: 'paid', amountDue: 1_000_000n },
        { status: 'overdue', amountDue: 500_000n },
        { status: 'upcoming', amountDue: 300_000n },
        { status: 'waived', amountDue: 900_000n },
      ]),
    ).toEqual({ due: 1_800_000n, paid: 1_000_000n, outstanding: 500_000n });
  });
});

describe('isJustRecorded (hanko stamp)', () => {
  const at = '2027-01-05T03:00:00.000Z';
  const t0 = Date.parse(at);
  it('is true right after recording and up to 30 s later', () => {
    expect(isJustRecorded(at, t0)).toBe(true);
    expect(isJustRecorded(at, t0 + 30_000)).toBe(true);
  });
  it('is false afterwards', () => {
    expect(isJustRecorded(at, t0 + 30_001)).toBe(false);
  });
  it('tolerates a few seconds of clock skew, not more', () => {
    expect(isJustRecorded(at, t0 - 4_000)).toBe(true);
    expect(isJustRecorded(at, t0 - 60_000)).toBe(false);
  });
  it('is false for an unparsable time', () => {
    expect(isJustRecorded('not a date', t0)).toBe(false);
  });
});
