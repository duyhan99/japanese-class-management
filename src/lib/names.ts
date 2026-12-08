/**
 * The name a greeting calls someone by: the last word of the display name
 * (Vietnamese given name), without a "(…)" note or a leading "Cô"/"Thầy".
 * "Nguyễn Thị Mai" → "Mai", "Cô Huế" → "Huế". Falls back to the whole name.
 */
export function callName(displayName: string): string {
  const words = displayName
    .replace(/\([^)]*\)/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length > 1 && /^(cô|thầy)$/i.test(words[0] ?? '')) words.shift();
  return words.at(-1) ?? displayName.trim();
}
