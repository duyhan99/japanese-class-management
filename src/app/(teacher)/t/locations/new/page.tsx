import { PageHeader } from '@/components/shared/page-header';
import { ui } from '@/components/ui/styles';
import { LocationForm } from '@/features/locations/components/location-form';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';

export default async function NewLocationPage() {
  await requireRole('teacher');
  return (
    <>
      <PageHeader
        ja={vi.ja.locations}
        title={vi.locations.newTitle}
        back={{ href: '/t/locations', label: vi.locations.back }}
      />
      <section className={`${ui.card} ${ui.cardBody} max-w-3xl`}>
        <LocationForm />
      </section>
    </>
  );
}
