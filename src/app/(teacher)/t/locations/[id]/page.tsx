import Link from 'next/link';
import { notFound } from 'next/navigation';

import { Badge } from '@/components/shared/badge';
import { ui } from '@/components/ui/styles';
import { LocationActiveForm } from '@/features/locations/components/location-active-form';
import { LocationForm } from '@/features/locations/components/location-form';
import { getLocation } from '@/features/locations/queries';
import { locationIdSchema } from '@/features/locations/schemas';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';

const l = vi.locations;

export default async function LocationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const id = locationIdSchema.safeParse((await params).id);
  if (!id.success) notFound();
  const [, loc] = await Promise.all([requireRole('teacher'), getLocation(id.data)]);
  if (!loc) notFound();
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <Link href="/t/locations" className="text-sm">
        {l.back}
      </Link>
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold break-words">{loc.name}</h1>
        <div className="flex flex-wrap items-center gap-3">
          {loc.isActive ? null : <Badge tone="neutral" mark="○" label={l.inactiveBadge} />}
          {loc.mapUrl ? (
            <a href={loc.mapUrl} target="_blank" rel="noopener noreferrer" className="text-sm">
              {l.openMap} ↗
            </a>
          ) : null}
        </div>
      </div>
      <section className={`${ui.card} flex flex-col gap-4 p-5 md:p-6`}>
        <h2 className="text-lg font-bold">{l.detailTitle}</h2>
        <LocationForm location={loc} />
      </section>
      <section className={`${ui.card} p-5 md:p-6`}>
        <LocationActiveForm locationId={loc.id} active={loc.isActive} />
      </section>
    </div>
  );
}
