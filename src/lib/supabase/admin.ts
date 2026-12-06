import 'server-only';

import { createClient } from '@supabase/supabase-js';

import { getSupabasePublicEnv } from '@/lib/env';

/**
 * Privileged client using the Supabase SECRET key. It bypasses RLS.
 *
 * ADR-002 / ADR-012: allowed ONLY for account provisioning (create login,
 * reset password, lock/unlock), replacing an erased login's e-mail (OD-19)
 * and the teacher bootstrap. Every caller first checks an active teacher.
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
