import { PageHeader } from '@/components/shared/page-header';
import { ui } from '@/components/ui/styles';
import { StudentImportForm } from '@/features/students/components/import-form';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';

export default async function ImportStudentsPage() {
  await requireRole('teacher');
  return (
    <>
      <PageHeader
        ja={vi.ja.students}
        title={vi.students.import.title}
        intro={vi.students.import.intro}
        back={{ href: '/t/students', label: vi.students.back }}
      />
      <section className={`${ui.card} ${ui.cardBody}`}>
        <StudentImportForm />
      </section>
    </>
  );
}
