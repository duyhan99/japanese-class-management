/**
 * Pure helpers for locations (Phase 3b). Unit-tested; no I/O.
 */

/** Trims and collapses inner whitespace (the DB compares lower(btrim(name))). */
export function normalizeLocationName(input: string): string {
  return input.trim().replace(/\s+/g, ' ');
}

/** A map link must be an absolute https URL without spaces (matches the DB check). */
export function isHttpsUrl(input: string): boolean {
  if (/\s/.test(input) || input.length > 2000) return false;
  try {
    const u = new URL(input);
    return u.protocol === 'https:' && u.hostname.length > 0;
  } catch {
    return false;
  }
}
