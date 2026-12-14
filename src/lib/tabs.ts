/**
 * Tab from a `?tab=` search param (teacher detail pages, B3 14-Dec-2026).
 * Anything unknown, missing or repeated falls back to the default: never an error.
 */
export function parseTab<T extends string>(
  value: string | string[] | undefined,
  allowed: readonly T[],
  fallback: T,
): T {
  const v = Array.isArray(value) ? value[0] : value;
  return allowed.find((t) => t === v) ?? fallback;
}
