import { describe, expect, it } from 'vitest';
import {
  homePathForRole,
  isPathForRole,
  postSignInPath,
  safeRedirectPath,
  validateNewPassword,
} from '../../src/features/auth/logic';

describe('safeRedirectPath — open redirect protection', () => {
  it('keeps same-origin paths', () => {
    expect(safeRedirectPath('/s')).toBe('/s');
    expect(safeRedirectPath('/t/students?x=1')).toBe('/t/students?x=1');
  });

  it('falls back for missing or unsafe values', () => {
    for (const bad of [
      null,
      undefined,
      '',
      'https://evil.com',
      '//evil.com',
      '/\\evil.com',
      'javascript:alert(1)',
      '/a\nb',
      '/login',
      '/login?next=/t',
    ]) {
      expect(safeRedirectPath(bad)).toBe('/');
    }
  });
});

describe('role routing (AC2.1, AC2.2)', () => {
  it('maps roles to their home', () => {
    expect(homePathForRole('teacher')).toBe('/t');
    expect(homePathForRole('student')).toBe('/s');
  });

  it('recognises each role area', () => {
    expect(isPathForRole('/t', 'teacher')).toBe(true);
    expect(isPathForRole('/t/students', 'teacher')).toBe(true);
    expect(isPathForRole('/t', 'student')).toBe(false);
    expect(isPathForRole('/teacher-fake', 'teacher')).toBe(false);
    expect(isPathForRole('/s/account', 'student')).toBe(true);
  });

  it('never sends a student into the teacher area after sign-in', () => {
    expect(postSignInPath('/t/students', 'student')).toBe('/s');
    expect(postSignInPath('/s/account', 'student')).toBe('/s/account');
    expect(postSignInPath('/t/students', 'teacher')).toBe('/t/students');
    expect(postSignInPath('https://evil.com', 'teacher')).toBe('/t');
    expect(postSignInPath(null, 'student')).toBe('/s');
  });
});

describe('validateNewPassword (OD-14)', () => {
  it('enforces length boundaries 9 / 10 / 72 / 73', () => {
    expect(validateNewPassword('a'.repeat(9), 'a'.repeat(9))).toBe('tooShort');
    expect(validateNewPassword('a'.repeat(10), 'a'.repeat(10))).toBeNull();
    expect(validateNewPassword('a'.repeat(72), 'a'.repeat(72))).toBeNull();
    expect(validateNewPassword('a'.repeat(73), 'a'.repeat(73))).toBe('tooLong');
  });

  it('counts bytes, not characters, for the bcrypt limit (Vietnamese diacritics)', () => {
    const pw = 'ệ'.repeat(25); // 25 chars, 75 bytes in UTF-8
    expect(validateNewPassword(pw, pw)).toBe('tooLong');
  });

  it('requires the confirmation to match', () => {
    expect(validateNewPassword('hoctiengnhat1', 'hoctiengnhat2')).toBe('mismatch');
  });
});
