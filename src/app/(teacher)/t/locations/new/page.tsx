import Link from 'next/link';

import { ui } from '@/components/ui/styles';
import { LocationForm } from '@/features/locations/components/location-form';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';

export default async function NewLocationPage() {
  await requireRole('teacher');
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <Link href="/t/locations" className="text-sm">
        {vi.locations.back}
      </Link>
      <h1 className="text-3xl font-bold">{vi.locations.newTitle}</h1>
      <section className={`${ui.card} p-5 md:p-6`}>
        <LocationForm />
      </section>
    </div>
  );
}
