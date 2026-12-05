'use server';

// Phase 1 deployment spike (AC1.5). Remove in Phase 2.

import { formatDateTime } from '@/lib/time';
import { vi } from '@/lib/i18n/vi';
import { createClient } from '@/lib/supabase/server';

export type PingState = { message: string | null; ok: boolean };

export async function pingDatabase(): Promise<PingState> {
  const supabase = await createClient();

  // 1) authenticate — validated against the auth server's signing keys.
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) return { ok: false, message: vi.spike.actionFailed };

  // 2) no input to validate; 3) DB call under the user's session (RLS applies).
  const started = performance.now();
  const { error } = await supabase.rpc('health_check');
  const ms = Math.round(performance.now() - started);
  if (error) return { ok: false, message: vi.spike.actionFailed };

  return { ok: true, message: vi.spike.actionResult(ms, formatDateTime(Date.now())) };
}
