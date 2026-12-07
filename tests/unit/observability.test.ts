import { describe, expect, it } from 'vitest';

import { describeDbFailure, describeShapeFailure } from '@/lib/observability';

const base = 'https://abc.supabase.co';

describe('describeDbFailure', () => {
  it('ignores successful calls and non-PostgREST paths', () => {
    expect(describeDbFailure('GET', `${base}/rest/v1/students`, 200, null)).toBeNull();
    expect(describeDbFailure('POST', `${base}/auth/v1/token`, 400, { code: 'x' })).toBeNull();
    expect(describeDbFailure('GET', 'not a url', 500, null)).toBeNull();
  });

  it('logs a missing column as an error with table, status, code and message', () => {
    const line = describeDbFailure(
      'get',
      `${base}/rest/v1/students?select=id,anonymized_at&email=eq.a@b.c`,
      400,
      {
        code: '42703',
        message: 'column students.anonymized_at does not exist',
        details: 'secret@example.com',
      },
    );
    expect(line).toEqual({
      level: 'error',
      text: '[db] GET students → 400 42703 — column students.anonymized_at does not exist',
    });
    // Never the query string or the details (personal data).
    expect(line?.text).not.toContain('a@b.c');
    expect(line?.text).not.toContain('secret@example.com');
  });

  it('logs expected business errors as warnings', () => {
    for (const code of ['P0001', '23505', '42501']) {
      expect(
        describeDbFailure('POST', `${base}/rest/v1/rpc/approve_request`, 400, { code })?.level,
      ).toBe('warn');
    }
    expect(describeDbFailure('POST', `${base}/rest/v1/rpc/x`, 500, { code: 'P0001' })?.level).toBe(
      'error',
    );
  });

  it('copes with a body that is not a PostgREST error', () => {
    expect(describeDbFailure('GET', `${base}/rest/v1/rpc/get_my_sessions`, 502, null)).toEqual({
      level: 'error',
      text: '[db] GET rpc/get_my_sessions → 502',
    });
  });
});

describe('describeShapeFailure', () => {
  it('lists paths and codes once, with the row index collapsed', () => {
    const line = describeShapeFailure('listStudents', [
      { path: [0, 'anonymized_at'], code: 'invalid_type' },
      { path: [1, 'anonymized_at'], code: 'invalid_type' },
      { path: [], code: 'invalid_type' },
    ]);
    expect(line).toEqual({
      level: 'error',
      text: '[query:listStudents] unexpected data shape — *.anonymized_at (invalid_type), (root) (invalid_type)',
    });
  });
});
