import { describe, expect, it } from 'vitest';

import { buildCsp, newNonce } from '@/lib/security/csp';

describe('buildCsp', () => {
  it('allows only self plus the nonce for scripts and styles in production', () => {
    const csp = buildCsp('abc');
    expect(csp).toContain("script-src 'self' 'nonce-abc' 'strict-dynamic'");
    expect(csp).toContain("style-src 'self' 'nonce-abc'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).not.toContain('unsafe-eval');
    expect(csp).not.toContain('unsafe-inline');
    expect(csp).toContain('upgrade-insecure-requests');
  });

  it('connects only to self unless the Supabase origin is given (OD-40 direct upload)', () => {
    expect(buildCsp('abc')).toContain("connect-src 'self';");
    const csp = buildCsp('abc', { supabaseOrigin: 'https://abc.supabase.co/' });
    expect(csp).toContain("connect-src 'self' https://abc.supabase.co;");
    expect(buildCsp('abc', { supabaseOrigin: 'javascript:alert(1)' })).toContain(
      "connect-src 'self';",
    );
    expect(buildCsp('abc', { supabaseOrigin: 'not a url' })).toContain("connect-src 'self';");
  });

  it('adds unsafe-eval only in development (React dev tools need it)', () => {
    expect(buildCsp('abc', { dev: true })).toContain("'unsafe-eval'");
  });
});

describe('newNonce', () => {
  it('is random base64 of 16 bytes', () => {
    const a = newNonce();
    expect(a).toMatch(/^[A-Za-z0-9+/]{22}==$/);
    expect(newNonce()).not.toBe(a);
  });
});
