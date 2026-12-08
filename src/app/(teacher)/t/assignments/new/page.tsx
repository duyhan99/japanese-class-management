import { PageHeader } from '@/components/shared/page-header';
import { ui } from '@/components/ui/styles';
import { AssignmentForm } from '@/features/assignments/components/assignment-form';
import { assignableClasses } from '@/features/assignments/queries';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';

export default async function NewAssignmentPage({
  searchParams,
}: {
  searchParams: Promise<{ classId?: string }>;
}) {
  const [, classes, { classId }] = await Promise.all([
    requireRole('teacher'),
    assignableClasses(),
    searchParams,
  ]);
  return (
    <>
      <PageHeader
        ja={vi.ja.assignments}
        title={vi.assignments.newTitle}
        back={{ href: '/t/assignments', label: vi.assignments.back }}
      />
      <section className={`${ui.card} ${ui.cardBody} max-w-3xl`}>
        <AssignmentForm
          classes={classes}
          defaultClassId={classes.some((c) => c.id === classId) ? classId : undefined}
        />
      </section>
    </>
  );
}
