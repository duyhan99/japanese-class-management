/** Monthly tuition and payments (Phase 7). Pure functions only. */

export const PAYMENT_METHODS = ['cash', 'bank_transfer', 'other'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const FEE_BASES = ['class_fee', 'prorated', 'manual'] as const;
export type FeeBasis = (typeof FEE_BASES)[number];

/** BR-FEE-14 without Partial (OD-38). */
export const TUITION_STATUSES = ['waived', 'paid', 'upcoming', 'overdue', 'unpaid'] as const;
export type TuitionStatus = (typeof TUITION_STATUSES)[number];

export const MAX_AMOUNT = 1_000_000_000n;
export const MAX_REASON_LENGTH = 500;
export const MAX_REFERENCE_LENGTH = 100;
/** How far ahead a month can be billed (OD-30: paying ahead month by month). */
export const MAX_MONTHS_AHEAD = 12;

const MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;

/** `yyyy-MM` → true when it is a real month. */
export function isMonth(input: string): boolean {
  return MONTH_RE.test(input);
}

/** `yyyy-MM` → `yyyy-MM-01`, the stored billing month (BR-FEE-10). */
export function monthStart(month: string): string {
  return `${month}-01`;
}

/** `yyyy-MM-dd` (any day) → `yyyy-MM`. */
export function monthOfDate(localDate: string): string {
  return localDate.slice(0, 7);
}

/** `yyyy-MM` plus `n` months (may be negative). */
export function addMonths(month: string, n: number): string {
  const m = MONTH_RE.exec(month);
  if (!m) throw new RangeError(`Invalid month: ${month}`);
  const total = Number(m[1]) * 12 + (Number(m[2]) - 1) + n;
  const y = Math.floor(total / 12);
  const mm = (total % 12) + 1;
  return `${String(y).padStart(4, '0')}-${String(mm).padStart(2, '0')}`;
}

/** Whole months from `a` to `b` (`yyyy-MM`). */
export function monthsBetween(a: string, b: string): number {
  const [ay, am] = a.split('-').map(Number) as [number, number];
  const [by, bm] = b.split('-').map(Number) as [number, number];
  return (by - ay) * 12 + (bm - am);
}

/** A month the database accepts: from 2000 up to MAX_MONTHS_AHEAD after the current month. */
export function monthAllowed(month: string, currentMonth: string): boolean {
  return (
    isMonth(month) && month >= '2000-01' && monthsBetween(currentMonth, month) <= MAX_MONTHS_AHEAD
  );
}

/**
 * Derived status (BR-FEE-14, OD-38, AC7.4). Dates are local `yyyy-MM-dd`.
 * Waived → Paid (valid payment, or nothing due) → Upcoming (month not started)
 * → Overdue (after the due date) → Unpaid.
 */
export function tuitionStatus(
  t: {
    isWaived: boolean;
    amountDue: bigint;
    hasPayment: boolean;
    billingMonth: string;
    dueDate: string | null;
  },
  today: string,
): TuitionStatus {
  if (t.isWaived) return 'waived';
  if (t.hasPayment || t.amountDue === 0n) return 'paid';
  if (today < t.billingMonth) return 'upcoming';
  if (t.dueDate !== null && today > t.dueDate) return 'overdue';
  return 'unpaid';
}

/** Still owed: Unpaid or Overdue. */
export function isOutstanding(status: TuitionStatus): boolean {
  return status === 'unpaid' || status === 'overdue';
}

/**
 * Parses an amount typed by the teacher ("1.200.000", "1200000 ₫").
 * Returns null for empty input, 'invalid' for anything else that is not 0…MAX_AMOUNT.
 */
export function parseAmount(raw: string): bigint | null | 'invalid' {
  const cleaned = raw.trim().replace(/[\s. ₫đ]|VND/gi, '');
  if (cleaned === '') return null;
  if (!/^\d{1,13}$/.test(cleaned)) return 'invalid';
  const v = BigInt(cleaned);
  return v > MAX_AMOUNT ? 'invalid' : v;
}

/** Trims and collapses spaces; empty → null; longer than max → 'invalid'. */
export function cleanText(raw: string, max: number): string | null | 'invalid' {
  const t = raw.trim().replace(/\s+/g, ' ');
  if (t === '') return null;
  return t.length > max ? 'invalid' : t;
}

/** Totals for a list of records, in đồng. */
export function totals(rows: readonly { status: TuitionStatus; amountDue: bigint }[]): {
  due: bigint;
  paid: bigint;
  outstanding: bigint;
} {
  let due = 0n;
  let paid = 0n;
  let outstanding = 0n;
  for (const r of rows) {
    if (r.status === 'waived') continue;
    due += r.amountDue;
    if (r.status === 'paid') paid += r.amountDue;
    else if (isOutstanding(r.status)) outstanding += r.amountDue;
  }
  return { due, paid, outstanding };
}

/** How long after recording a payment its row shows the hanko stamp animation. */
export const JUST_RECORDED_MS = 30_000;

/**
 * True for a payment recorded in the last JUST_RECORDED_MS (a 「済」 stamp is
 * pressed onto the row once, right after the teacher records it). An
 * unparsable time or one in the future (clock skew) counts as not recent.
 */
export function isJustRecorded(recordedAt: string, nowMs: number): boolean {
  const at = Date.parse(recordedAt);
  if (Number.isNaN(at)) return false;
  const age = nowMs - at;
  return age >= -5_000 && age <= JUST_RECORDED_MS;
}

export type GenerateResult = 'created' | 'exists' | 'no_fee';
