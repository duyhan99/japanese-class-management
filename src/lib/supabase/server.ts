import 'server-only';

import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

import { getSupabasePublicEnv } from '@/lib/env';
import { loggingFetch } from '@/lib/server/observe';

/**
 * Request-scoped Supabase client acting as the signed-in user (ADR-002).
 * RLS applies to every query. On the server, verify identity with
 * `auth.getClaims()` / `auth.getUser()` — never trust `auth.getSession()`.
 */
export async function createClient() {
  const cookieStore = await cookies();
  const { url, publishableKey } = getSupabasePublicEnv();

  return createServerClient(url, publishableKey, {
    // Failed database calls leave a line in the Worker log (observe.ts).
    global: { fetch: loggingFetch },
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Called from a Server Component: cookies are read-only there.
          // proxy.ts refreshes the session, so this is safe to ignore.
        }
      },
    },
  });
}
