import 'server-only';

import { createClient } from '@supabase/supabase-js';

import { getSupabasePublicEnv } from '@/lib/env';

/**
 * Privileged client using the Supabase SECRET key. It bypasses RLS.
 *
 * ADR-002: allowed ONLY for user invitation and teacher bootstrap (Phase 2).
 * Never use it for business operations, never import it from a Client
 * Component, and never expose the key through a NEXT_PUBLIC_* variable.
 */
export function createAdminClient() {
  const { url } = getSupabasePublicEnv();
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!secretKey) {
    throw new Error('Missing SUPABASE_SECRET_KEY (server-only).');
  }
  return createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
