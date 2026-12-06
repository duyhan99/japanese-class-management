import { describe, expect, it } from 'vitest';
import {
  TEMP_PASSWORD_ALPHABET,
  TEMP_PASSWORD_LENGTH,
  accountStatusView,
  generateTempPassword,
} from '../../src/features/accounts/logic';

const cryptoBytes = (n: number) => crypto.getRandomValues(new Uint8Array(n));

describe('generateTempPassword (OD-14)', () => {
  it('has the expected length and only unambiguous characters', () => {
    for (let i = 0; i < 200; i++) {
      const pw = generateTempPassword(cryptoBytes);
      expect(pw).toHaveLength(TEMP_PASSWORD_LENGTH);
      for (const ch of pw) expect(TEMP_PASSWORD_ALPHABET.includes(ch)).toBe(true);
      expect(pw).not.toMatch(/[0O1lI]/);
    }
  });

  it('meets the 10-character password policy', () => {
    expect(TEMP_PASSWORD_LENGTH).toBeGreaterThanOrEqual(10);
  });

  it('rejects biased bytes instead of wrapping them (rejection sampling)', () => {
    // Alphabet of 56 → bytes >= 224 must be skipped.
    let call = 0;
    const fake = (n: number) => {
      call++;
      return call === 1 ? new Uint8Array(n).fill(255) : new Uint8Array(n).fill(0);
    };
    expect(generateTempPassword(fake, 4)).toBe('AAAA');
    expect(call).toBe(2);
  });

  it('is different every time with real randomness', () => {
    const set = new Set(Array.from({ length: 100 }, () => generateTempPassword(cryptoBytes)));
    expect(set.size).toBe(100);
  });
});

describe('accountStatusView', () => {
  it('covers every combination the teacher list shows', () => {
    expect(
      accountStatusView({ hasAccount: false, profileStatus: null, mustChangePassword: null }),
    ).toBe('noAccount');
    expect(
      accountStatusView({
        hasAccount: false,
        profileStatus: null,
        mustChangePassword: null,
        recordStatus: 'inactive',
      }),
    ).toBe('recordInactive');
    expect(
      accountStatusView({ hasAccount: true, profileStatus: 'inactive', mustChangePassword: true }),
    ).toBe('inactive');
    expect(
      accountStatusView({ hasAccount: true, profileStatus: 'active', mustChangePassword: true }),
    ).toBe('mustChangePassword');
    expect(
      accountStatusView({ hasAccount: true, profileStatus: 'active', mustChangePassword: false }),
    ).toBe('active');
  });

  it('shows an erased record as erased, whatever else is set (OD-19)', () => {
    expect(
      accountStatusView({
        hasAccount: true,
        profileStatus: 'inactive',
        mustChangePassword: false,
        erased: true,
      }),
    ).toBe('erased');
    expect(
      accountStatusView({
        hasAccount: false,
        profileStatus: null,
        mustChangePassword: null,
        recordStatus: 'inactive',
        erased: true,
      }),
    ).toBe('erased');
  });
});
