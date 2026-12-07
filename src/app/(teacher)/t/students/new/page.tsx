import { Mochi } from '@/components/shared/mochi';
import { PageHeader } from '@/components/shared/page-header';
import { ui } from '@/components/ui/styles';
import { StudentForm } from '@/features/students/components/student-form';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';

export default async function NewStudentPage() {
  await requireRole('teacher');
  return (
    <>
      <PageHeader
        ja={vi.ja.students}
        title={vi.students.newTitle}
        intro={vi.students.newIntro}
        back={{ href: '/t/students', label: vi.students.back }}
      />
      <div className="flex flex-wrap items-start gap-4">
        <section className={`${ui.card} ${ui.cardBody} flex-[3_1_460px]`}>
          <StudentForm mode="create" />
        </section>
        <aside className={`${ui.cardTip} flex flex-[2_1_280px] items-start gap-4 p-5 md:p-6`}>
          <Mochi className="w-16 flex-none" />
          <p className="text-sm">{vi.students.newTip}</p>
        </aside>
      </div>
    </>
  );
}
