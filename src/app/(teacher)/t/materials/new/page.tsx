import { PageHeader } from '@/components/shared/page-header';
import { ui } from '@/components/ui/styles';
import { MaterialForm } from '@/features/materials/components/material-form';
import { shareableClasses } from '@/features/materials/queries';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';

export default async function NewMaterialPage() {
  const [, classes] = await Promise.all([requireRole('teacher'), shareableClasses()]);
  return (
    <>
      <PageHeader
        ja={vi.ja.materials}
        title={vi.materials.newTitle}
        back={{ href: '/t/materials', label: vi.materials.back }}
      />
      <section className={`${ui.card} ${ui.cardBody} max-w-3xl`}>
        <MaterialForm classes={classes} />
      </section>
    </>
  );
}
