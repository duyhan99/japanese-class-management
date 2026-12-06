/**
 * Pure helpers for student records (Phase 3a). Unit-tested; no I/O.
 */
import { parseLocalDate, type LocalDate } from '@/lib/time';

/** Collapses inner whitespace and trims; the DB applies the same rule (update_my_name). */
export function normalizeName(input: string): string {
  return input.trim().replace(/\s+/g, ' ');
}

/**
 * Vietnamese phone numbers, stored as "+84" + 9 digits (DATABASE-DESIGN §5.2).
 * Accepts 0905 123 456 · 0905.123.456 · +84 905 123 456 · 84905123456.
 * Returns null for an empty input and 'invalid' when it cannot be read.
 */
export function normalizePhone(input: string): string | null | 'invalid' {
  const compact = input.replace(/[\s.\-()]/g, '');
  if (compact === '') return null;
  const m = /^(?:\+84|84|0)([1-9][0-9]{8})$/.exec(compact);
  return m ? `+84${m[1]}` : 'invalid';
}

/** "+84905123456" → "0905 123 456" (display). Anything else is returned unchanged. */
export function formatPhone(stored: string): string {
  const m = /^\+84([0-9]{3})([0-9]{3})([0-9]{3})$/.exec(stored);
  return m ? `0${m[1]} ${m[2]} ${m[3]}` : stored;
}

export const MIN_AGE = 5;
export const MAX_AGE = 100;

/** Whole years between two local dates (calendar arithmetic, no time zones). */
export function ageOn(dateOfBirth: LocalDate, today: LocalDate): number {
  const b = parseLocalDate(dateOfBirth);
  const t = parseLocalDate(today);
  let age = t.year - b.year;
  if (t.month < b.month || (t.month === b.month && t.day < b.day)) age -= 1;
  return age;
}

/** BUSINESS-RULES-REVIEW §2: optional, in the past, age 5–100. */
export function dateOfBirthProblem(
  dateOfBirth: LocalDate,
  today: LocalDate,
): 'invalid' | 'future' | 'tooYoung' | 'tooOld' | null {
  try {
    parseLocalDate(dateOfBirth);
  } catch {
    return 'invalid';
  }
  if (dateOfBirth >= today) return 'future';
  const age = ageOn(dateOfBirth, today);
  if (age < MIN_AGE) return 'tooYoung';
  if (age > MAX_AGE) return 'tooOld';
  return null;
}

export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
export type AvatarExt = 'jpg' | 'png' | 'webp';
export const AVATAR_CONTENT_TYPE: Record<AvatarExt, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

/** Detects JPG/PNG/WebP from the file's first bytes (the declared type is not trusted). */
export function sniffImageType(head: Uint8Array): AvatarExt | null {
  const at = (i: number) => head[i];
  if (at(0) === 0xff && at(1) === 0xd8 && at(2) === 0xff) return 'jpg';
  if (
    at(0) === 0x89 &&
    at(1) === 0x50 &&
    at(2) === 0x4e &&
    at(3) === 0x47 &&
    at(4) === 0x0d &&
    at(5) === 0x0a &&
    at(6) === 0x1a &&
    at(7) === 0x0a
  )
    return 'png';
  const ascii = (from: number, to: number) => String.fromCharCode(...head.slice(from, to));
  if (head.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'webp';
  return null;
}

export function avatarProblem(
  size: number,
  head: Uint8Array,
): 'empty' | 'tooLarge' | 'type' | null {
  if (size === 0) return 'empty';
  if (size > AVATAR_MAX_BYTES) return 'tooLarge';
  return sniffImageType(head) ? null : 'type';
}

/** Storage object name: <profile_id>/<random uuid>.<ext> (matches the DB check). */
export function avatarObjectPath(profileId: string, fileId: string, ext: AvatarExt): string {
  return `${profileId}/${fileId}.${ext}`;
}

/**
 * URL of the avatar image route, with the file id as a cache-buster, or null
 * when there is no avatar. The route checks access with the caller's session.
 */
export function avatarSrc(profileId: string, avatarPath: string | null): string | null {
  if (!avatarPath) return null;
  const file = avatarPath.split('/').pop() ?? '';
  return `/api/avatars/${profileId}?v=${encodeURIComponent(file)}`;
}

/** Initial for the avatar placeholder: first letter of the given (last) name. */
export function nameInitial(name: string): string {
  return name.trim().split(/\s+/).pop()?.charAt(0).toUpperCase() || '?';
}

export const AVATAR_TONES = ['sky', 'cream', 'pink', 'mint'] as const;
export type AvatarTone = (typeof AVATAR_TONES)[number];

/** Placeholder colour for a person, fixed by their name (design.md 2.1). */
export function avatarTone(name: string): AvatarTone {
  let h = 0;
  for (const ch of name.trim().normalize('NFC')) h = (h * 31 + (ch.codePointAt(0) ?? 0)) >>> 0;
  return AVATAR_TONES[h % AVATAR_TONES.length] ?? 'sky';
}

/** Lower-case, no Vietnamese diacritics (đ → d), single spaces — for search. */
export function foldForSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** True when every word of the query appears in the name, email or phone (any order). */
export function matchesStudentQuery(
  student: { fullName: string; email: string | null; phone: string | null },
  query: string,
): boolean {
  const words = foldForSearch(query).split(' ').filter(Boolean);
  if (words.length === 0) return true;
  const phone = student.phone
    ? `${student.phone} ${formatPhone(student.phone).replace(/ /g, '')}`
    : '';
  const haystack = foldForSearch(`${student.fullName} ${student.email ?? ''} ${phone}`);
  return words.every((w) => haystack.includes(w));
}
