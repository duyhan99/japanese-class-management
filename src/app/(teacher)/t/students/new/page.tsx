import Link from 'next/link';

import { ui } from '@/components/ui/styles';
import { StudentForm } from '@/features/students/components/student-form';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';

export default async function NewStudentPage() {
  await requireRole('teacher');
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <Link href="/t/students" className="text-sm">
        {vi.students.back}
      </Link>
      <h1 className="text-3xl font-bold">{vi.students.newTitle}</h1>
      <section className={`${ui.card} p-5 md:p-6`}>
        <StudentForm mode="create" />
      </section>
    </div>
  );
}
