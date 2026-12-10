import { describe, expect, it } from 'vitest';

import {
  canJoinOnline,
  classProgress,
  checkTimeRange,
  cleanText,
  countResults,
  defaultGenerateRange,
  groupBy,
  minutesOf,
  rangeOk,
  sessionState,
} from '@/features/schedule/logic';

describe('minutesOf / checkTimeRange', () => {
  it('reads HH:mm', () => {
    expect(minutesOf('18:30')).toBe(18 * 60 + 30);
    expect(minutesOf('25:00')).toBeNull();
    expect(minutesOf('6:00')).toBeNull();
  });
  it('validates a session time range', () => {
    expect(checkTimeRange('18:00', '19:30')).toBeNull();
    expect(checkTimeRange('x', '19:30')).toBe('start');
    expect(checkTimeRange('18:00', '')).toBe('end');
    expect(checkTimeRange('19:30', '18:00')).toBe('order');
    expect(checkTimeRange('18:00', '18:00')).toBe('order');
    expect(checkTimeRange('06:00', '18:00')).toBeNull();
    expect(checkTimeRange('06:00', '18:01')).toBe('tooLong');
  });
});

describe('rangeOk', () => {
  it('accepts 0–366 days, in order', () => {
    expect(rangeOk('2027-01-01', '2027-01-01')).toBe(true);
    expect(rangeOk('2027-01-01', '2028-01-02')).toBe(true); // 366 days
    expect(rangeOk('2027-01-01', '2028-01-03')).toBe(false);
    expect(rangeOk('2027-01-02', '2027-01-01')).toBe(false);
  });
});

describe('sessionState', () => {
  const end = '2027-01-04T12:30:00Z';
  const now = Date.parse(end);
  it('cancelled wins, then done once ended, else upcoming', () => {
    expect(sessionState({ status: 'cancelled', endAt: end }, now + 1)).toBe('cancelled');
    expect(sessionState({ status: 'scheduled', endAt: end }, now)).toBe('done');
    expect(sessionState({ status: 'scheduled', endAt: end }, now - 1)).toBe('upcoming');
  });
});

describe('groupBy / countResults', () => {
  it('groups in first-seen order', () => {
    expect(groupBy(['a1', 'b1', 'a2'], (s) => s[0] ?? '')).toEqual([
      ['a', ['a1', 'a2']],
      ['b', ['b1']],
    ]);
  });
  it('counts generation results', () => {
    expect(
      countResults([{ result: 'created' }, { result: 'created' }, { result: 'conflict' }]),
    ).toEqual({ created: 2, exists: 0, conflict: 1 });
  });
});

describe('cleanText', () => {
  it('trims, collapses spaces, empty → null, too long → invalid', () => {
    expect(cleanText('  Bài   5 ', 200)).toBe('Bài 5');
    expect(cleanText('   ', 200)).toBeNull();
    expect(cleanText('x'.repeat(201), 200)).toBe('invalid');
  });
});

describe('defaultGenerateRange', () => {
  it('starts today or at the later class start', () => {
    expect(defaultGenerateRange('2027-01-10', '2027-01-04', '2027-03-31')).toEqual({
      from: '2027-01-10',
      to: '2027-03-31',
    });
    expect(defaultGenerateRange('2026-12-06', '2027-01-04', null)).toEqual({
      from: '2027-01-04',
      to: '2027-01-31',
    });
  });
  it('falls back to four weeks when the end is past, missing or too far', () => {
    expect(defaultGenerateRange('2027-07-01', null, '2027-06-30').to).toBe('2027-07-28');
    expect(defaultGenerateRange('2027-01-01', null, '2029-01-01').to).toBe('2027-01-28');
  });
});

describe('canJoinOnline (OD-39)', () => {
  const s = {
    startAt: '2030-02-04T11:00:00Z', // 18:00 in Viet Nam
    endAt: '2030-02-04T12:30:00Z',
    status: 'scheduled' as const,
  };
  const at = (iso: string) => Date.parse(iso);

  it('opens 15 minutes before the start and closes at the end', () => {
    expect(canJoinOnline(s, at('2030-02-04T10:44:59Z'))).toBe(false);
    expect(canJoinOnline(s, at('2030-02-04T10:45:00Z'))).toBe(true);
    expect(canJoinOnline(s, at('2030-02-04T12:29:59Z'))).toBe(true);
    expect(canJoinOnline(s, at('2030-02-04T12:30:00Z'))).toBe(false);
  });

  it('never opens for a cancelled session or bad times', () => {
    expect(canJoinOnline({ ...s, status: 'cancelled' }, at('2030-02-04T11:10:00Z'))).toBe(false);
    expect(canJoinOnline({ ...s, startAt: 'x' }, at('2030-02-04T11:10:00Z'))).toBe(false);
  });
});

describe('classProgress', () => {
  const now = Date.parse('2026-12-10T12:00:00Z');
  const s = (classId: string, status: 'scheduled' | 'cancelled', endAt: string) => ({
    classId,
    status,
    endAt,
  });
  it('counts finished and total sessions per class, ignoring cancelled ones', () => {
    const map = classProgress(
      [
        s('a', 'scheduled', '2026-12-01T12:00:00Z'),
        s('a', 'scheduled', '2026-12-09T12:00:00Z'),
        s('a', 'cancelled', '2026-12-05T12:00:00Z'),
        s('a', 'scheduled', '2026-12-20T12:00:00Z'),
        s('b', 'scheduled', '2026-12-30T12:00:00Z'),
      ],
      now,
    );
    expect(map.get('a')).toEqual({ done: 2, total: 3 });
    expect(map.get('b')).toEqual({ done: 0, total: 1 });
    expect(map.get('c')).toBeUndefined();
  });
  it('a session ending exactly now is done; a bad date is skipped', () => {
    const map = classProgress(
      [s('a', 'scheduled', '2026-12-10T12:00:00Z'), s('a', 'scheduled', 'not a date')],
      now,
    );
    expect(map.get('a')).toEqual({ done: 1, total: 1 });
  });
});
