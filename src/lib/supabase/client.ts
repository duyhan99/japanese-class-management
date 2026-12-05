import { createBrowserClient } from '@supabase/ssr';

import { getSupabasePublicEnv } from '@/lib/env';

/** Browser client (publishable key + user session). Use only where a Client Component truly needs it. */
export function createClient() {
  const { url, publishableKey } = getSupabasePublicEnv();
  return createBrowserClient(url, publishableKey);
}
