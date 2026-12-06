import Link from 'next/link';

import { Badge } from '@/components/shared/badge';
import { ui } from '@/components/ui/styles';
import { listLocations } from '@/features/locations/queries';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';

const l = vi.locations;

export default async function LocationsPage() {
  const [, items] = await Promise.all([requireRole('teacher'), listLocations()]);
  return (
    <div className="flex max-w-5xl flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-bold">{l.title}</h1>
          <p className="max-w-2xl text-muted-foreground">{l.intro}</p>
        </div>
        <Link href="/t/locations/new" className={`${ui.btnPrimary} no-underline`}>
          {l.add}
        </Link>
      </div>
      <section className={`${ui.card} flex flex-col p-5 md:p-6`}>
        {items.length === 0 ? (
          <p className="py-4 text-muted-foreground">{l.empty}</p>
        ) : (
          <ul className="divide-y divide-border">
            {items.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/t/locations/${r.id}`}
                  className="flex items-center gap-3 rounded-lg py-3 text-foreground no-underline hover:bg-brand-soft md:px-2"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{r.name}</span>
                    <span className="block text-sm break-words text-muted-foreground">
                      {r.address ?? '—'}
                    </span>
                  </span>
                  {r.isActive ? null : <Badge tone="neutral" mark="○" label={l.inactiveBadge} />}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
