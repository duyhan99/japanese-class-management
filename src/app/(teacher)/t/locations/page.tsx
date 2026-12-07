import Link from 'next/link';

import { Badge } from '@/components/shared/badge';
import { EmptyState } from '@/components/shared/empty-state';
import { Icon } from '@/components/shared/icon';
import { PageHeader } from '@/components/shared/page-header';
import { StickerIcon } from '@/components/shared/sticker-icon';
import { ui } from '@/components/ui/styles';
import { listLocations } from '@/features/locations/queries';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';

const l = vi.locations;

export default async function LocationsPage() {
  const [, items] = await Promise.all([requireRole('teacher'), listLocations()]);
  return (
    <>
      <PageHeader
        ja={vi.ja.locations}
        title={l.title}
        intro={l.intro}
        actions={
          <Link href="/t/locations/new" className={ui.btnPrimary}>
            <Icon name="plus" size={18} />
            {l.add}
          </Link>
        }
      />
      {items.length === 0 ? (
        <section className={ui.card}>
          <EmptyState text={l.empty} />
        </section>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((r) => (
            <li key={r.id}>
              <Link
                href={`/t/locations/${r.id}`}
                className={`${ui.cardLink} flex h-full items-start gap-4 p-5 ${r.isActive ? '' : 'opacity-75'}`}
              >
                <StickerIcon name="pin" tone={r.isActive ? 'brand' : 'cream'} />
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="font-bold break-words">{r.name}</span>
                  <span className="text-sm break-words text-muted-foreground">
                    {r.address ?? '—'}
                  </span>
                  {r.isActive ? null : (
                    <span>
                      <Badge tone="neutral" mark="○" label={l.inactiveBadge} />
                    </span>
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
