import { describe, expect, it } from 'vitest';

import { CLASS_STATUSES } from '@/features/classes/logic';
import {
  acceptsStudents,
  canDeleteEnrollment,
  enrollmentErrorOf,
  isFull,
  myRequestView,
  parseReason,
  seatsLeft,
  sortRoster,
} from '@/features/enrollments/logic';

describe('capacity (OD-07)', () => {
  it('counts seats left; null capacity is unlimited', () => {
    expect(seatsLeft(10, 9)).toBe(1);
    expect(seatsLeft(10, 10)).toBe(0);
    expect(seatsLeft(10, 11)).toBe(-1);
    expect(seatsLeft(null, 99)).toBeNull();
  });
  it('is full at N, not at N-1; never when unlimited', () => {
    expect(isFull(10, 9)).toBe(false);
    expect(isFull(10, 10)).toBe(true);
    expect(isFull(10, 11)).toBe(true);
    expect(isFull(null, 100)).toBe(false);
  });
});

describe('class status', () => {
  it('only Open and In progress take students', () => {
    expect(CLASS_STATUSES.filter(acceptsStudents)).toEqual(['open', 'in_progress']);
  });
});

describe('mistake delete (owner, 06-Dec-2026)', () => {
  it('only an active direct enrollment', () => {
    expect(canDeleteEnrollment({ status: 'active', source: 'direct' })).toBe(true);
    expect(canDeleteEnrollment({ status: 'active', source: 'request' })).toBe(false);
    expect(canDeleteEnrollment({ status: 'withdrawn', source: 'direct' })).toBe(false);
    expect(canDeleteEnrollment({ status: 'completed', source: 'direct' })).toBe(false);
  });
});

describe('parseReason', () => {
  it('trims, collapses spaces, empty → null', () => {
    expect(parseReason('   ')).toBeNull();
    expect(parseReason('  Chuyển   lớp ')).toBe('Chuyển lớp');
  });
  it('rejects more than 500 characters', () => {
    expect(parseReason('a'.repeat(500))).toBe('a'.repeat(500));
    expect(parseReason('a'.repeat(501))).toBe('invalid');
  });
});

describe('enrollmentErrorOf', () => {
  it('maps the database error codes', () => {
    expect(enrollmentErrorOf('JC001')).toBe('full');
    expect(enrollmentErrorOf('JC002')).toBe('notAccepting');
    expect(enrollmentErrorOf('JC003')).toBe('notMistake');
    expect(enrollmentErrorOf('23505')).toBe('duplicate');
    expect(enrollmentErrorOf('22023')).toBe('wrongState');
    expect(enrollmentErrorOf('42501')).toBe('notAllowed');
    expect(enrollmentErrorOf('P0002')).toBe('notFound');
    expect(enrollmentErrorOf('JC004')).toBe('alreadyIn');
    expect(enrollmentErrorOf(undefined)).toBe('generic');
  });
});

describe('sortRoster', () => {
  it('splits active (by Vietnamese name) and history (newest end first)', () => {
    const rows = [
      { status: 'active' as const, fullName: 'Đỗ An', endDate: null },
      { status: 'withdrawn' as const, fullName: 'Bình', endDate: '2027-01-10' },
      { status: 'active' as const, fullName: 'Châu', endDate: null },
      { status: 'completed' as const, fullName: 'An', endDate: '2027-03-01' },
    ];
    const { active, history } = sortRoster(rows);
    expect(active.map((r) => r.fullName)).toEqual(['Châu', 'Đỗ An']);
    expect(history.map((r) => r.fullName)).toEqual(['An', 'Bình']);
  });
});

describe('myRequestView (catalogue card)', () => {
  it('pending shows cancel, rejected shows the reason, anything else lets the student ask', () => {
    expect(
      myRequestView({ requestId: 'r1', requestStatus: 'pending', requestReason: null }),
    ).toEqual({
      kind: 'pending',
      requestId: 'r1',
    });
    expect(
      myRequestView({ requestId: 'r1', requestStatus: 'rejected', requestReason: 'Chưa đủ' }),
    ).toEqual({ kind: 'rejected', reason: 'Chưa đủ' });
    for (const s of ['approved', 'cancelled'] as const)
      expect(myRequestView({ requestId: 'r1', requestStatus: s, requestReason: null })).toEqual({
        kind: 'none',
      });
    expect(myRequestView({ requestId: null, requestStatus: null, requestReason: null })).toEqual({
      kind: 'none',
    });
  });
});
