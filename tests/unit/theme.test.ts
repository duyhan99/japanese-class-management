import { describe, expect, it } from 'vitest';

import { parseTheme, themeAttribute, themeCookieString } from '@/lib/theme';

describe('theme', () => {
  it('reads a stored choice and falls back to the device', () => {
    expect(parseTheme('dark')).toBe('dark');
    expect(parseTheme('light')).toBe('light');
    expect(parseTheme('system')).toBe('system');
    expect(parseTheme(undefined)).toBe('system');
    expect(parseTheme('')).toBe('system');
    expect(parseTheme('<script>')).toBe('system');
  });

  it('sets data-theme only for an explicit choice', () => {
    expect(themeAttribute('dark')).toBe('dark');
    expect(themeAttribute('light')).toBe('light');
    expect(themeAttribute('system')).toBeUndefined();
  });

  it('builds the cookie: a year for a choice, expired for "follow the device"', () => {
    expect(themeCookieString('dark')).toBe(
      'haku-theme=dark; path=/; SameSite=Lax; max-age=31536000',
    );
    expect(themeCookieString('system')).toBe('haku-theme=; path=/; SameSite=Lax; max-age=0');
  });
});
