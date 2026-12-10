import { RouteModal } from '@/components/shared/route-modal';
import { StudentForm } from '@/features/students/components/student-form';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';

// The same form as /t/students/new, shown as a dialog over the student list.
export default async function NewStudentModal() {
  await requireRole('teacher');
  return (
    <RouteModal title={vi.students.newTitle} intro={vi.students.newIntro} size="lg">
      <StudentForm mode="create" />
    </RouteModal>
  );
}
