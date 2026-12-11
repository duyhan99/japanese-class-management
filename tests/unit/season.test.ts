import { describe, expect, it } from 'vitest';

import { seasonOf } from '@/lib/season';

describe('seasonOf (Vietnamese seasons, banner theme)', () => {
  it('spring is February to April', () => {
    for (const m of ['02', '03', '04']) expect(seasonOf(`2027-${m}-15`)).toBe('spring');
  });
  it('summer is May to July', () => {
    for (const m of ['05', '06', '07']) expect(seasonOf(`2027-${m}-15`)).toBe('summer');
  });
  it('autumn is August to October', () => {
    for (const m of ['08', '09', '10']) expect(seasonOf(`2027-${m}-15`)).toBe('autumn');
  });
  it('winter is November to January, across the new year', () => {
    expect(seasonOf('2026-11-01')).toBe('winter');
    expect(seasonOf('2026-12-31')).toBe('winter');
    expect(seasonOf('2027-01-31')).toBe('winter');
    expect(seasonOf('2027-02-01')).toBe('spring');
  });
});
