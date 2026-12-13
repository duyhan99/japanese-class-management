/**
 * Colour theme (13-Dec-2026): light, dark, or follow the device (the default).
 * The choice lives in a plain cookie so the root layout can set `data-theme`
 * on <html> on the server (no script, no flash); it is a display preference,
 * not personal data, so the client may set it.
 */
export const THEMES = ['system', 'light', 'dark'] as const;
export type Theme = (typeof THEMES)[number];

export const THEME_COOKIE = 'haku-theme';
const ONE_YEAR_SECONDS = 365 * 24 * 60 * 60;

/** Anything unknown (missing cookie, tampered value) means "follow the device". */
export function parseTheme(value: string | undefined | null): Theme {
  return THEMES.find((t) => t === value) ?? 'system';
}

/** `data-theme` value for the <html> element; undefined = no attribute (follow the device). */
export function themeAttribute(theme: Theme): 'light' | 'dark' | undefined {
  return theme === 'system' ? undefined : theme;
}

/** The `document.cookie` assignment that stores a choice ("system" removes the cookie). */
export function themeCookieString(theme: Theme): string {
  const base = `${THEME_COOKIE}=${theme === 'system' ? '' : theme}; path=/; SameSite=Lax`;
  return theme === 'system' ? `${base}; max-age=0` : `${base}; max-age=${ONE_YEAR_SECONDS}`;
}

/** Applies a choice in the browser: `data-theme` on <html> now, the cookie for the next page load. */
export function applyTheme(theme: Theme, doc: Document = document): void {
  const attr = themeAttribute(theme);
  if (attr) doc.documentElement.dataset.theme = attr;
  else delete doc.documentElement.dataset.theme;
  doc.cookie = themeCookieString(theme);
}
