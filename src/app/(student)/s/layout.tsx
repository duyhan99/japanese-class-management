import { StudentTabBar } from '@/components/shared/student-tab-bar';
import { requireRole } from '@/lib/auth/session';

// Students only; a teacher is sent to /t, a signed-out user to /login.
export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  await requireRole('student');
  return (
    <div className="mx-auto min-h-dvh max-w-md">
      <main className="page-stack flex flex-col gap-4 px-5 pt-6 pb-28">{children}</main>
      <StudentTabBar />
    </div>
  );
}
