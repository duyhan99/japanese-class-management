import { describe, expect, it } from 'vitest';

import { callName } from '@/lib/names';

describe('callName', () => {
  it('takes the given name (last word)', () => {
    expect(callName('Nguyễn Thị Mai')).toBe('Mai');
    expect(callName('  Mai  ')).toBe('Mai');
  });
  it('drops a leading Cô/Thầy and a note in brackets', () => {
    expect(callName('Cô Huế')).toBe('Huế');
    expect(callName('cô Huế (local)')).toBe('Huế');
    expect(callName('Thầy Nam')).toBe('Nam');
  });
  it('keeps a single word, even an honorific', () => {
    expect(callName('Cô')).toBe('Cô');
    expect(callName('Huế')).toBe('Huế');
  });
});
