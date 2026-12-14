import { describe, expect, it } from 'vitest';

import { parseTab } from '@/lib/tabs';

const ALLOWED = ['submissions', 'brief', 'settings'] as const;

describe('parseTab', () => {
  it('keeps a known tab', () => {
    expect(parseTab('brief', ALLOWED, 'submissions')).toBe('brief');
  });
  it('falls back for unknown, empty or missing values', () => {
    expect(parseTab('nope', ALLOWED, 'submissions')).toBe('submissions');
    expect(parseTab('', ALLOWED, 'brief')).toBe('brief');
    expect(parseTab(undefined, ALLOWED, 'settings')).toBe('settings');
  });
  it('uses the first of a repeated param', () => {
    expect(parseTab(['settings', 'brief'], ALLOWED, 'submissions')).toBe('settings');
    expect(parseTab(['x', 'brief'], ALLOWED, 'submissions')).toBe('submissions');
  });
});
