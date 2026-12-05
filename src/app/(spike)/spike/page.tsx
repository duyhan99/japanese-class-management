import { redirect } from 'next/navigation';

import { signOut } from '@/features/auth/actions';
import { PingButton } from '@/features/spike/components/ping-button';
import { vi } from '@/lib/i18n/vi';
import { createClient } from '@/lib/supabase/server';
import { formatDateTime } from '@/lib/time';

// Phase 1 deployment spike (AC1.5): protected page + server action + sign-out.
// Remove in Phase 2 when the real role dashboards exist.
export default async function SpikePage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect('/login?next=/spike');

  const started = performance.now();
  const { error } = await supabase.rpc('health_check');
  const dbMs = Math.round(performance.now() - started);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 p-6">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">{vi.spike.title}</h1>
        <p className="text-muted-foreground text-sm">{vi.spike.description}</p>
      </div>

      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
        <dt className="text-muted-foreground">{vi.auth.email}</dt>
        <dd>{data.claims.email ?? '—'}</dd>
        <dt className="text-muted-foreground">{vi.spike.serverTime}</dt>
        <dd>{formatDateTime(Date.now())}</dd>
        <dt className="text-muted-foreground">{vi.spike.dbRoundTrip}</dt>
        <dd>{error ? vi.common.genericError : vi.spike.ms(dbMs)}</dd>
      </dl>

      <PingButton />

      <form action={signOut}>
        <button type="submit" className="text-sm underline">
          {vi.auth.signOut}
        </button>
      </form>
    </main>
  );
}
