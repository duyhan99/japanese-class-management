import { RouteModal } from '@/components/shared/route-modal';
import { LocationForm } from '@/features/locations/components/location-form';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';

// The same form as /t/locations/new, shown as a dialog over the location list.
export default async function NewLocationModal() {
  await requireRole('teacher');
  return (
    <RouteModal title={vi.locations.newTitle}>
      <LocationForm />
    </RouteModal>
  );
}
