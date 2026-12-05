/**
 * Money helpers — integer Vietnamese đồng only (ADR-009, OD-12, OD-26).
 *
 * Stored in PostgreSQL as `bigint`. VND has no minor unit, so there is never a
 * fractional amount and never a float. PostgREST returns `bigint` as a JSON
 * number; amounts must stay within Number.MAX_SAFE_INTEGER when they arrive
 * that way, which is far above any tuition amount.
 */

export type Vnd = bigint;

/** Accepts a bigint, a safe integer number, or a digit string (dots/spaces/₫ allowed as formatting). */
export function toVnd(value: bigint | number | string): Vnd {
  if (typeof value === 'bigint') return value;
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value)) {
      throw new RangeError(`VND amount must be a safe integer, got ${value}`);
    }
    return BigInt(value);
  }
  const cleaned = value.trim().replace(/[\s. ₫đ]|VND/gi, '');
  if (!/^-?\d+$/.test(cleaned)) {
    throw new RangeError(`Invalid VND amount: "${value}"`);
  }
  return BigInt(cleaned);
}

/** Parses user input for an amount that must be strictly positive (e.g. a payment). */
export function parsePositiveVnd(value: string | number | bigint): Vnd {
  const v = toVnd(value);
  if (v <= 0n) throw new RangeError('Amount must be greater than 0');
  return v;
}

/** `1.500.000 ₫` — dot thousands separator, non-breaking space before ₫. */
export function formatVnd(value: bigint | number | string): string {
  const v = toVnd(value);
  const negative = v < 0n;
  const digits = (negative ? -v : v).toString();
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${negative ? '-' : ''}${grouped} ₫`;
}

export function sumVnd(values: ReadonlyArray<bigint | number | string>): Vnd {
  return values.reduce<Vnd>((acc, v) => acc + toVnd(v), 0n);
}
