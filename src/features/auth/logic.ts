/**
 * Pure auth helpers (unit-tested).
 */

const DEFAULT_AFTER_SIGN_IN = '/spike';

/**
 * Returns a same-origin path to redirect to after sign-in.
 * Rejects absolute URLs, protocol-relative URLs (`//evil.com`) and
 * backslash tricks to prevent open redirects.
 */
export function safeRedirectPath(
  next: string | null | undefined,
  fallback = DEFAULT_AFTER_SIGN_IN,
): string {
  if (!next) return fallback;
  if (!next.startsWith('/')) return fallback;
  if (next.startsWith('//') || next.startsWith('/\\')) return fallback;
  if (next.includes('\\')) return fallback;
  for (let i = 0; i < next.length; i++) {
    if (next.charCodeAt(i) < 0x20 || next.charCodeAt(i) === 0x7f) return fallback;
  }
  if (next === '/login') return fallback;
  return next;
}
