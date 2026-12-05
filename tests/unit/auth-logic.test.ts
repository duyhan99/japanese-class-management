import { describe, expect, it } from 'vitest';
import { safeRedirectPath } from '../../src/features/auth/logic';

describe('safeRedirectPath — open redirect protection', () => {
  it('keeps same-origin paths', () => {
    expect(safeRedirectPath('/spike')).toBe('/spike');
    expect(safeRedirectPath('/t/classes?x=1')).toBe('/t/classes?x=1');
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
    ]) {
      expect(safeRedirectPath(bad)).toBe('/spike');
    }
  });
});
