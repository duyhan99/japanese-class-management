import { redirect } from 'next/navigation';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const { runSafely } = await import('@/lib/server/safe-action');

describe('runSafely', () => {
  afterEach(() => vi.restoreAllMocks());

  it('returns the body result', async () => {
    await expect(runSafely('t', 'fallback', async () => 'ok')).resolves.toBe('ok');
  });

  it('turns an unexpected error into the fallback and logs only name + message', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const result = await runSafely('createStudentAccount', { ok: false }, async () => {
      throw new Error('Missing SUPABASE_SECRET_KEY (server-only).');
    });
    expect(result).toEqual({ ok: false });
    expect(log).toHaveBeenCalledWith(
      '[action:createStudentAccount] unexpected failure — Error: Missing SUPABASE_SECRET_KEY (server-only).',
    );
  });

  it('re-throws Next.js redirects', async () => {
    await expect(
      runSafely('signIn', 'fallback', async () => {
        redirect('/t');
      }),
    ).rejects.toMatchObject({ digest: expect.stringContaining('NEXT_REDIRECT') });
  });
});
