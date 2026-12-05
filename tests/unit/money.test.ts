import { describe, expect, it } from 'vitest';
import { formatVnd, parsePositiveVnd, sumVnd, toVnd } from '../../src/lib/money';

const NBSP = ' ';

describe('money — integer VND', () => {
  it('formats as 1.500.000 ₫ (OD-26)', () => {
    expect(formatVnd(1_500_000n)).toBe(`1.500.000${NBSP}₫`);
    expect(formatVnd(0)).toBe(`0${NBSP}₫`);
    expect(formatVnd(999)).toBe(`999${NBSP}₫`);
    expect(formatVnd(1000)).toBe(`1.000${NBSP}₫`);
    expect(formatVnd(-250_000)).toBe(`-250.000${NBSP}₫`);
  });

  it('handles amounts beyond Number.MAX_SAFE_INTEGER as bigint', () => {
    expect(formatVnd(12_345_678_901_234_567_890n)).toBe(`12.345.678.901.234.567.890${NBSP}₫`);
  });

  it('never accepts fractional or unsafe numbers', () => {
    expect(() => toVnd(1500.5)).toThrow(RangeError);
    expect(() => toVnd(Number.MAX_SAFE_INTEGER + 1)).toThrow(RangeError);
    expect(() => toVnd('1,5')).toThrow(RangeError);
    expect(() => toVnd('abc')).toThrow(RangeError);
  });

  it('parses formatted user input', () => {
    expect(toVnd('1.500.000 ₫')).toBe(1_500_000n);
    expect(toVnd(' 2000000 ')).toBe(2_000_000n);
    expect(toVnd('300.000đ')).toBe(300_000n);
  });

  it('payment amounts must be > 0 (boundaries 0 and 1)', () => {
    expect(() => parsePositiveVnd(0)).toThrow(RangeError);
    expect(() => parsePositiveVnd('-1')).toThrow(RangeError);
    expect(parsePositiveVnd(1)).toBe(1n);
  });

  it('sums mixed inputs exactly', () => {
    expect(sumVnd([500_000, '500.000', 1n])).toBe(1_000_001n);
    expect(sumVnd([])).toBe(0n);
  });
});
