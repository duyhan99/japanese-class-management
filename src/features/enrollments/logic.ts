import type { ClassStatus } from '@/features/classes/logic';

/** Enrollments and enrollment requests (Phase 4). Pure functions only. */

export const ENROLLMENT_STATUSES = ['active', 'withdrawn', 'completed'] as const;
export type EnrollmentStatus = (typeof ENROLLMENT_STATUSES)[number];

export const REQUEST_STATUSES = ['pending', 'approved', 'rejected', 'cancelled'] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const ENROLLMENT_SOURCES = ['request', 'direct'] as const;
export type EnrollmentSource = (typeof ENROLLMENT_SOURCES)[number];

export const MAX_REASON_LENGTH = 500;

/** Only Open and In-progress classes take new students (OD-34). */
export function acceptsStudents(status: ClassStatus): boolean {
  return status === 'open' || status === 'in_progress';
}

/** Seats left; null = unlimited. Negative when the teacher went over capacity (OD-07). */
export function seatsLeft(capacity: number | null, active: number): number | null {
  return capacity === null ? null : capacity - active;
}

/** Adding one more student needs the teacher's confirmation (OD-07). */
export function isFull(capacity: number | null, active: number): boolean {
  return capacity !== null && active >= capacity;
}

/** Owner, 06-Dec-2026: only a direct enrollment still active can be deleted as a mistake. */
export function canDeleteEnrollment(e: { status: EnrollmentStatus; source: EnrollmentSource }) {
  return e.status === 'active' && e.source === 'direct';
}

/** Optional reason: trimmed, '' → null, too long → 'invalid'. */
export function parseReason(raw: string): string | null | 'invalid' {
  const t = raw.trim().replace(/\s+/g, ' ');
  if (t === '') return null;
  return t.length > MAX_REASON_LENGTH ? 'invalid' : t;
}

export type EnrollmentError =
  | 'notAllowed'
  | 'notFound'
  | 'duplicate'
  | 'full'
  | 'notAccepting'
  | 'wrongState'
  | 'notMistake'
  | 'alreadyIn'
  | 'generic';

/** Maps the SQLSTATE codes of the enrollment functions (migration 20261210000000). */
export function enrollmentErrorOf(code: string | undefined | null): EnrollmentError {
  switch (code) {
    case '42501':
      return 'notAllowed';
    case 'P0002':
      return 'notFound';
    case '23505':
      return 'duplicate';
    case 'JC001':
      return 'full';
    case 'JC002':
      return 'notAccepting';
    case '22023':
      return 'wrongState';
    case 'JC003':
      return 'notMistake';
    case 'JC004':
      return 'alreadyIn';
    default:
      return 'generic';
  }
}

/** Active rows first (by name), then history newest first. */
export function sortRoster<
  T extends { status: EnrollmentStatus; fullName: string; endDate: string | null },
>(rows: T[]): { active: T[]; history: T[] } {
  const active = rows
    .filter((r) => r.status === 'active')
    .sort((a, b) => a.fullName.localeCompare(b.fullName, 'vi'));
  const history = rows
    .filter((r) => r.status !== 'active')
    .sort(
      (a, b) =>
        (b.endDate ?? '').localeCompare(a.endDate ?? '') ||
        a.fullName.localeCompare(b.fullName, 'vi'),
    );
  return { active, history };
}

/** What the catalogue card shows for the student's own latest request. */
export type MyRequestView =
  | { kind: 'none' }
  | { kind: 'pending'; requestId: string }
  | { kind: 'rejected'; reason: string | null };

export function myRequestView(r: {
  requestId: string | null;
  requestStatus: RequestStatus | null;
  requestReason: string | null;
}): MyRequestView {
  if (r.requestId && r.requestStatus === 'pending')
    return { kind: 'pending', requestId: r.requestId };
  if (r.requestStatus === 'rejected') return { kind: 'rejected', reason: r.requestReason };
  return { kind: 'none' };
}
