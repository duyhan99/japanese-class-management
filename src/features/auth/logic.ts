/**
 * Pure auth helpers (unit-tested).
 */

export type UserRole = 'teacher' | 'student';

export const PASSWORD_MIN_LENGTH = 10;
/** bcrypt only uses the first 72 bytes; refuse longer input instead of silently truncating. */
export const PASSWORD_MAX_LENGTH = 72;

export const CHANGE_PASSWORD_PATH = '/change-password';
export const LOGIN_PATH = '/login';

/** Landing page for each role (AC2.1). */
export function homePathForRole(role: UserRole): '/t' | '/s' {
  return role === 'teacher' ? '/t' : '/s';
}

/** True when `pathname` belongs to the area of `role` (`/t…` teacher, `/s…` student). */
export function isPathForRole(pathname: string, role: UserRole): boolean {
  const home = homePathForRole(role);
  return pathname === home || pathname.startsWith(`${home}/`);
}

/**
 * Returns a same-origin path to redirect to after sign-in.
 * Rejects absolute URLs, protocol-relative URLs (`//evil.com`) and
 * backslash tricks to prevent open redirects. The default `/` sends the
 * user to their role's home.
 */
export function safeRedirectPath(next: string | null | undefined, fallback = '/'): string {
  if (!next) return fallback;
  if (!next.startsWith('/')) return fallback;
  if (next.startsWith('//') || next.startsWith('/\\')) return fallback;
  if (next.includes('\\')) return fallback;
  for (let i = 0; i < next.length; i++) {
    if (next.charCodeAt(i) < 0x20 || next.charCodeAt(i) === 0x7f) return fallback;
  }
  if (next === LOGIN_PATH || next.startsWith(`${LOGIN_PATH}?`)) return fallback;
  return next;
}

/**
 * After sign-in: honour `next` only if it is inside the user's own area,
 * otherwise go to the role's home (a student never bounces to /t).
 */
export function postSignInPath(next: string | null | undefined, role: UserRole): string {
  const safe = safeRedirectPath(next, '');
  if (safe && isPathForRole(safe.split('?')[0] ?? '', role)) return safe;
  return homePathForRole(role);
}

export type NewPasswordProblem = 'tooShort' | 'tooLong' | 'mismatch';

/** OD-14 forced change and any later change: length policy + confirmation. */
export function validateNewPassword(password: string, confirm: string): NewPasswordProblem | null {
  if (password.length < PASSWORD_MIN_LENGTH) return 'tooShort';
  if (new TextEncoder().encode(password).length > PASSWORD_MAX_LENGTH) return 'tooLong';
  if (password !== confirm) return 'mismatch';
  return null;
}
