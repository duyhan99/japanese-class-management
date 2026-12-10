import { RouteModal } from '@/components/shared/route-modal';
import { MaterialForm } from '@/features/materials/components/material-form';
import { shareableClasses } from '@/features/materials/queries';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';

// The same form as /t/materials/new, shown as a dialog over the material list.
export default async function NewMaterialModal() {
  const [, classes] = await Promise.all([requireRole('teacher'), shareableClasses()]);
  return (
    <RouteModal title={vi.materials.newTitle} size="lg">
      <MaterialForm classes={classes} />
    </RouteModal>
  );
}
