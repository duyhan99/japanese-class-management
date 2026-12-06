/**
 * Pure helpers for teacher-provisioned accounts (OD-14). Unit-tested.
 */

/** No look-alike characters (0/O, 1/l/I) — the password is read aloud or typed from a chat. */
export const TEMP_PASSWORD_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
export const TEMP_PASSWORD_LENGTH = 12;

/** Auth ban used for a locked account (~100 years; never 'infinity', GoTrue cannot read it). */
export const BAN_FOREVER = '876000h';

/**
 * Builds a temporary password from random bytes with rejection sampling
 * (no modulo bias). `nextBytes(n)` must return n cryptographically random
 * bytes; the caller passes crypto.getRandomValues-based input.
 */
export function generateTempPassword(
  nextBytes: (n: number) => Uint8Array,
  length: number = TEMP_PASSWORD_LENGTH,
  alphabet: string = TEMP_PASSWORD_ALPHABET,
): string {
  if (alphabet.length < 2 || alphabet.length > 256) throw new RangeError('Bad alphabet');
  const limit = 256 - (256 % alphabet.length); // accept bytes < limit
  let out = '';
  while (out.length < length) {
    for (const b of nextBytes(length * 2)) {
      if (b < limit) out += alphabet[b % alphabet.length];
      if (out.length === length) break;
    }
  }
  return out;
}

export type AccountStatusView =
  'active' | 'inactive' | 'mustChangePassword' | 'noAccount' | 'recordInactive' | 'erased';

/** What the teacher's list shows for one student. */
export function accountStatusView(input: {
  hasAccount: boolean;
  profileStatus: 'active' | 'inactive' | null;
  mustChangePassword: boolean | null;
  /** students.status — for a record without a login (OD-25). Defaults to active. */
  recordStatus?: 'active' | 'inactive';
  /** Personal data erased (OD-19): wins over every other state. */
  erased?: boolean;
}): AccountStatusView {
  if (input.erased) return 'erased';
  if (!input.hasAccount) return input.recordStatus === 'inactive' ? 'recordInactive' : 'noAccount';
  if (input.profileStatus === 'inactive') return 'inactive';
  if (input.mustChangePassword) return 'mustChangePassword';
  return 'active';
}
