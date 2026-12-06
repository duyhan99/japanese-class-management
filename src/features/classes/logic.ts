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
