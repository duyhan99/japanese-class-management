import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

/**
 * Guards the colour tokens in globals.css (WCAG 2.2): text pairs ≥ 4.5:1 and the
 * boundary of a form field ≥ 3:1 (1.4.11), in the light theme and in both copies
 * of the dark theme.
 */
const css = readFileSync(join(process.cwd(), 'src/app/globals.css'), 'utf8');

function block(start: RegExp): Record<string, string> {
  const m = start.exec(css);
  if (!m) throw new Error(`block not found: ${start}`);
  const open = css.indexOf('{', m.index);
  let depth = 0;
  let end = open;
  for (let i = open; i < css.length; i++) {
    if (css[i] === '{') depth++;
    if (css[i] === '}' && --depth === 0) {
      end = i;
      break;
    }
  }
  const tokens: Record<string, string> = {};
  for (const t of css.slice(open, end).matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\b/g)) {
    if (t[1] && t[2]) tokens[t[1]] = t[2];
  }
  return tokens;
}

const light = block(/^:root \{/m);
const darkAttr = block(/:root\[data-theme='dark'\] \{/);
const darkMedia = block(/:root:not\(\[data-theme='light'\]\) \{/);

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
}
function ratio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

// [foreground token, background token, minimum]
const pairs: [string, string, number][] = [
  ['foreground', 'background', 4.5],
  ['foreground', 'card', 4.5],
  ['muted-foreground', 'background', 4.5],
  ['muted-foreground', 'card', 4.5],
  ['primary', 'card', 4.5],
  ['primary', 'brand-soft', 4.5],
  ['primary-foreground', 'primary', 4.5],
  ['brand-ink', 'brand', 4.5],
  ['success', 'success-bg', 4.5],
  ['warning', 'warning-bg', 4.5],
  ['danger', 'danger-bg', 4.5],
  ['neutral', 'neutral-bg', 4.5],
  ['accent-torii', 'background', 4.5],
  ['input', 'card', 3],
];

describe.each([
  ['light', light],
  ['dark (data-theme)', darkAttr],
  ['dark (prefers-color-scheme)', darkMedia],
])('colour tokens, %s', (_name, t) => {
  it.each(pairs)('%s on %s ≥ %d:1', (fg, bg, min) => {
    expect(ratio(t[fg] ?? '', t[bg] ?? '')).toBeGreaterThanOrEqual(min);
  });
});

describe('dark theme blocks', () => {
  it('are identical', () => {
    expect(darkMedia).toEqual(darkAttr);
  });
});
