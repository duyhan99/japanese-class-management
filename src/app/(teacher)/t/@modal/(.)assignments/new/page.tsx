import { RouteModal } from '@/components/shared/route-modal';
import { AssignmentForm } from '@/features/assignments/components/assignment-form';
import { assignableClasses } from '@/features/assignments/queries';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';

// The same form as /t/assignments/new, shown as a dialog over the assignment list.
export default async function NewAssignmentModal({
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
    <RouteModal title={vi.assignments.newTitle} size="lg">
      <AssignmentForm
        classes={classes}
        defaultClassId={classes.some((c) => c.id === classId) ? classId : undefined}
      />
    </RouteModal>
  );
}
