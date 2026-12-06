import { describe, expect, it } from 'vitest';

import {
  AVATAR_MAX_BYTES,
  AVATAR_TONES,
  avatarTone,
  ageOn,
  avatarObjectPath,
  avatarProblem,
  dateOfBirthProblem,
  foldForSearch,
  formatPhone,
  matchesStudentQuery,
  nameInitial,
  normalizeName,
  normalizePhone,
  sniffImageType,
} from '@/features/students/logic';

const bytes = (...b: number[]) => new Uint8Array(b);
const PNG = bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0);
const JPG = bytes(0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0);
const WEBP = new Uint8Array(
  [...'RIFF']
    .map((c) => c.charCodeAt(0))
    .concat(
      [0, 0, 0, 0],
      [...'WEBP'].map((c) => c.charCodeAt(0)),
    ),
);
const GIF = new Uint8Array([...'GIF89a'].map((c) => c.charCodeAt(0)).concat([0, 0, 0, 0, 0, 0]));

describe('normalizeName', () => {
  it('trims and collapses spaces, keeps Vietnamese and Japanese', () => {
    expect(normalizeName('  Nguyễn   Thị  Mai ')).toBe('Nguyễn Thị Mai');
    expect(normalizeName('山田　太郎')).toBe('山田 太郎');
  });
});

describe('normalizePhone / formatPhone', () => {
  it.each([
    ['0905 123 456', '+84905123456'],
    ['0905.123.456', '+84905123456'],
    ['+84 905 123 456', '+84905123456'],
    ['84905123456', '+84905123456'],
    ['0234 382 1234', 'invalid'],
    ['0234 382 123', '+84234382123'],
  ])('%s → %s', (input, out) => {
    expect(normalizePhone(input)).toBe(out);
  });
  it('empty means no phone', () => {
    expect(normalizePhone('   ')).toBeNull();
  });
  it('rejects wrong lengths and a leading 0 after the prefix', () => {
    expect(normalizePhone('090512345')).toBe('invalid');
    expect(normalizePhone('09051234567')).toBe('invalid');
    expect(normalizePhone('+840905123456')).toBe('invalid');
    expect(normalizePhone('abc')).toBe('invalid');
  });
  it('formats for display', () => {
    expect(formatPhone('+84905123456')).toBe('0905 123 456');
    expect(formatPhone('weird')).toBe('weird');
  });
});

describe('date of birth', () => {
  it('computes whole years with the birthday rule', () => {
    expect(ageOn('2000-12-06', '2026-12-06')).toBe(26);
    expect(ageOn('2000-12-07', '2026-12-06')).toBe(25);
    expect(ageOn('2004-02-29', '2026-02-28')).toBe(21);
  });
  it('flags problems (age 5–100, past dates only)', () => {
    expect(dateOfBirthProblem('2000-01-01', '2026-12-06')).toBeNull();
    expect(dateOfBirthProblem('2026-12-06', '2026-12-06')).toBe('future');
    expect(dateOfBirthProblem('2022-01-01', '2026-12-06')).toBe('tooYoung');
    expect(dateOfBirthProblem('1925-01-01', '2026-12-06')).toBe('tooOld');
    expect(dateOfBirthProblem('2001-02-30', '2026-12-06')).toBe('invalid');
    expect(dateOfBirthProblem('06/12/2000', '2026-12-06')).toBe('invalid');
  });
});

describe('avatar', () => {
  it('sniffs JPG, PNG, WebP and nothing else', () => {
    expect(sniffImageType(JPG)).toBe('jpg');
    expect(sniffImageType(PNG)).toBe('png');
    expect(sniffImageType(WEBP)).toBe('webp');
    expect(sniffImageType(GIF)).toBeNull();
    expect(sniffImageType(bytes())).toBeNull();
  });
  it('checks size and type', () => {
    expect(avatarProblem(0, PNG)).toBe('empty');
    expect(avatarProblem(AVATAR_MAX_BYTES + 1, PNG)).toBe('tooLarge');
    expect(avatarProblem(AVATAR_MAX_BYTES, PNG)).toBeNull();
    expect(avatarProblem(100, GIF)).toBe('type');
  });
  it('builds the object path the DB accepts', () => {
    const p = avatarObjectPath(
      'f5222222-2222-4222-8222-222222222222',
      '11111111-1111-4111-8111-111111111111',
      'webp',
    );
    expect(p).toMatch(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp)$/);
  });
});

describe('nameInitial', () => {
  it('uses the given name (last word)', () => {
    expect(nameInitial('Nguyễn Thị Mai')).toBe('M');
    expect(nameInitial('   ')).toBe('?');
  });
});

describe('search', () => {
  const mai = { fullName: 'Nguyễn Thị Mai', email: 'hocvien.a@example.com', phone: '+84905123456' };
  it('ignores case and Vietnamese diacritics', () => {
    expect(foldForSearch('  ĐẶNG   Thị Mãi ')).toBe('dang thi mai');
    expect(matchesStudentQuery(mai, 'mai')).toBe(true);
    expect(matchesStudentQuery(mai, 'NGUYEN mai')).toBe(true);
    expect(matchesStudentQuery(mai, 'mai nguyen')).toBe(true);
  });
  it('matches email and phone in both forms', () => {
    expect(matchesStudentQuery(mai, 'hocvien.a')).toBe(true);
    expect(matchesStudentQuery(mai, '0905123')).toBe(true);
    expect(matchesStudentQuery(mai, '+8490512')).toBe(true);
  });
  it('empty query matches everything; unknown words match nothing', () => {
    expect(matchesStudentQuery(mai, '  ')).toBe(true);
    expect(matchesStudentQuery(mai, 'khoa')).toBe(false);
  });
});

describe('avatarTone', () => {
  it('is stable for a name and ignores surrounding spaces', () => {
    expect(avatarTone('Nguyễn Thị Mai')).toBe(avatarTone('  Nguyễn Thị Mai '));
    expect(AVATAR_TONES).toContain(avatarTone('Trần Minh Khoa'));
  });

  it('spreads different names over more than one tone', () => {
    const names = ['Mai', 'Khoa', 'Hà', 'Lan', 'Minh', 'Tuấn', 'Vy', 'Huế'];
    expect(new Set(names.map(avatarTone)).size).toBeGreaterThan(1);
  });
});
