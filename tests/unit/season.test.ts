import { describe, expect, it } from 'vitest';

import { seasonOf } from '@/lib/season';

describe('seasonOf (banner decoration)', () => {
  it('shows cherry blossom in March and April', () => {
    expect(seasonOf('2027-03-01')).toBe('sakura');
    expect(seasonOf('2027-04-30')).toBe('sakura');
  });
  it('shows snow in December and January', () => {
    expect(seasonOf('2026-12-07')).toBe('snow');
    expect(seasonOf('2027-01-31')).toBe('snow');
  });
  it('shows nothing in the other months', () => {
    for (const m of ['02', '05', '06', '07', '08', '09', '10', '11']) {
      expect(seasonOf(`2027-${m}-15`)).toBeNull();
    }
  });
});
