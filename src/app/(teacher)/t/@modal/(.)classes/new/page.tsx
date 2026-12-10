import { RouteModal } from '@/components/shared/route-modal';
import { ClassForm } from '@/features/classes/components/class-form';
import { locationOptions } from '@/features/classes/queries';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';

// The same form as /t/classes/new, shown as a dialog over the class list.
export default async function NewClassModal() {
  const [, locations] = await Promise.all([requireRole('teacher'), locationOptions()]);
  return (
    <RouteModal title={vi.classes.newTitle} intro={vi.classes.newIntro} size="lg">
      <ClassForm locations={locations} />
    </RouteModal>
  );
}
