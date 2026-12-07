import { notFound } from 'next/navigation';

import { Badge } from '@/components/shared/badge';
import { Icon } from '@/components/shared/icon';
import { PageHeader } from '@/components/shared/page-header';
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
    <>
      <PageHeader
        ja={vi.ja.locations}
        title={loc.name}
        back={{ href: '/t/locations', label: l.back }}
        intro={
          loc.isActive && !loc.mapUrl ? undefined : (
            <span className="flex flex-wrap items-center gap-3">
              {loc.isActive ? null : <Badge tone="neutral" mark="○" label={l.inactiveBadge} />}
              {loc.mapUrl ? (
                <a
                  href={loc.mapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={ui.btnSoft}
                >
                  <Icon name="map" size={18} />
                  {l.openMap}
                </a>
              ) : null}
            </span>
          )
        }
      />
      <div className="flex flex-wrap items-start gap-4">
        <section className={`${ui.card} ${ui.cardBody} flex-[3_1_460px]`}>
          <h2 className={ui.cardTitle}>{l.detailTitle}</h2>
          <LocationForm location={loc} />
        </section>
        <section className={`${ui.card} ${ui.cardBody} flex-[2_1_280px]`}>
          <LocationActiveForm locationId={loc.id} active={loc.isActive} />
        </section>
      </div>
    </>
  );
}
