/**
 * Pure helpers for classes (Phase 3b). Unit-tested; no I/O.
 * The lifecycle mirrors app.class_status_allowed() in the database (OD-34).
 */
import { parseLocalDate, type LocalDate } from '@/lib/time';

export const CLASS_STATUSES = ['draft', 'open', 'in_progress', 'closed', 'archived'] as const;
export type ClassStatus = (typeof CLASS_STATUSES)[number];

// Owner, 06-Dec-2026: Draft/Open → Closed is allowed (class cancelled before it starts).
const NEXT: Record<ClassStatus, readonly ClassStatus[]> = {
  draft: ['open', 'closed'],
  open: ['in_progress', 'closed'],
  in_progress: ['open', 'closed'],
  closed: ['archived'],
  archived: [],
};

/** Statuses the class may move to from `status` (OD-34). */
export function nextStatuses(status: ClassStatus): readonly ClassStatus[] {
  return NEXT[status];
}

export function canTransition(from: ClassStatus, to: ClassStatus): boolean {
  return NEXT[from].includes(to);
}

/** Transitions the teacher must confirm: they cannot be undone. */
export function needsConfirmation(to: ClassStatus): to is 'closed' | 'archived' {
  return to === 'closed' || to === 'archived';
}

/** Only a Draft class may be deleted: students never saw it, so no history is lost. */
export function canDelete(status: ClassStatus): boolean {
  return status === 'draft';
}

/** Archived classes are read-only (AC3.5). */
export function isReadOnly(status: ClassStatus): boolean {
  return status === 'archived';
}

/** List filters on the teacher's class page. */
export const CLASS_FILTERS = ['current', 'closed', 'archived', 'all'] as const;
export type ClassFilter = (typeof CLASS_FILTERS)[number];

export function parseClassFilter(input: string | undefined): ClassFilter {
  return (CLASS_FILTERS as readonly string[]).includes(input ?? '')
    ? (input as ClassFilter)
    : 'current';
}

export function statusesFor(filter: ClassFilter): readonly ClassStatus[] {
  switch (filter) {
    case 'current':
      return ['draft', 'open', 'in_progress'];
    case 'closed':
      return ['closed'];
    case 'archived':
      return ['archived'];
    case 'all':
      return CLASS_STATUSES;
  }
}

export const CLASS_CODE_RE = /^[A-Z0-9-]{2,20}$/;

/** "  n5 2027 01 " → "N5-2027-01": upper-case, spaces/underscores become "-". */
export function normalizeClassCode(input: string): string {
  return input
    .trim()
    .toUpperCase()
    .replace(/[\s_]+/g, '-');
}

/** OD-07: the class form pre-fills 10; empty means unlimited. */
export const DEFAULT_CAPACITY = 10;
export const MAX_CAPACITY = 100;

/** '' → null (unlimited); "12" → 12; anything else → 'invalid'. */
export function parseCapacity(input: string): number | null | 'invalid' {
  const t = input.trim();
  if (t === '') return null;
  if (!/^[0-9]{1,3}$/.test(t)) return 'invalid';
  const n = Number(t);
  return n >= 1 && n <= MAX_CAPACITY ? n : 'invalid';
}

/** True when both dates are set and the end is before the start. */
export function endBeforeStart(start: LocalDate | null, end: LocalDate | null): boolean {
  return start !== null && end !== null && end < start;
}

/** Valid yyyy-MM-dd calendar date. */
export function isLocalDate(input: string): boolean {
  try {
    parseLocalDate(input);
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Class fees (Phase 3c, BR-FEE-12, AC3.3). Teacher only (OD-36).
// ---------------------------------------------------------------------------

export const MAX_MONTHLY_FEE = 100_000_000n;

export type ClassFee = {
  id: string;
  monthlyFee: bigint;
  effectiveFrom: LocalDate;
  note: string | null;
};

/** "1.200.000", "1 200 000 ₫", "1200000" → 1200000n; 0 allowed; a comma (decimal in Vietnamese) or anything else → 'invalid'. */
export function parseMonthlyFee(input: string): bigint | 'invalid' {
  const cleaned = input.trim().replace(/[\s.₫đ]|VND/gi, '');
  if (!/^[0-9]{1,9}$/.test(cleaned)) return 'invalid';
  const v = BigInt(cleaned);
  return v <= MAX_MONTHLY_FEE ? v : 'invalid';
}

/** Fee in force on `date`: latest effective_from ≤ date (mirrors app.class_fee_on). */
export function feeOn<T extends Pick<ClassFee, 'effectiveFrom'>>(
  fees: readonly T[],
  date: LocalDate,
): T | null {
  let best: T | null = null;
  for (const f of fees) {
    if (f.effectiveFrom <= date && (!best || f.effectiveFrom > best.effectiveFrom)) best = f;
  }
  return best;
}

export type FeeTimeline<T> = { current: T | null; upcoming: T[]; past: T[] };

/** Current fee, upcoming fees (soonest first) and past fees (latest first). */
export function feeTimeline<T extends Pick<ClassFee, 'effectiveFrom'>>(
  fees: readonly T[],
  today: LocalDate,
): FeeTimeline<T> {
  const current = feeOn(fees, today);
  const upcoming = fees
    .filter((f) => f.effectiveFrom > today)
    .sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
  const past = fees
    .filter((f) => f !== current && f.effectiveFrom <= today)
    .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom));
  return { current, upcoming, past };
}

/** Only a fee that has not taken effect yet may be deleted (matches the RLS policy). */
export function canDeleteFee(effectiveFrom: LocalDate, today: LocalDate): boolean {
  return effectiveFrom > today;
}

export const CLASS_TONES = ['aqua', 'gold', 'sky', 'pink'] as const;
export type ClassTone = (typeof CLASS_TONES)[number];

/** Colour of a class on calendars and cards (design.md 2.1), fixed by its code. */
export function classTone(code: string): ClassTone {
  let h = 0;
  for (const ch of code.trim().toUpperCase()) h = (h * 31 + (ch.codePointAt(0) ?? 0)) >>> 0;
  return CLASS_TONES[h % CLASS_TONES.length] ?? 'aqua';
}
