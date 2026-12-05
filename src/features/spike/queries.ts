import 'server-only';

// Phase 1 deployment spike (AC1.5). Remove in Phase 2.

import { formatDateTime } from '@/lib/time';
import type { createClient } from '@/lib/supabase/server';

type ServerClient = Awaited<ReturnType<typeof createClient>>;

export type SpikeProbe = { ok: boolean; dbMs: number; serverTime: string };

/** Times one health_check() round trip from the server to the database. */
export async function probeDatabase(supabase: ServerClient): Promise<SpikeProbe> {
  const started = performance.now();
  const { error } = await supabase.rpc('health_check');
  const dbMs = Math.round(performance.now() - started);
  return { ok: !error, dbMs, serverTime: formatDateTime(Date.now()) };
}
