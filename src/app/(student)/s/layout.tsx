import { StudentTabBar } from '@/components/shared/student-tab-bar';
import { requireRole } from '@/lib/auth/session';

// Phones: one column + bottom tab bar. From md: sidebar + wider content.
// Students only; a teacher is sent to /t, a signed-out user to /login.
export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  await requireRole('student');
  return (
    <div className="min-h-dvh md:pl-60">
      <main className="page-stack mx-auto flex max-w-md flex-col gap-4 px-5 pt-6 pb-28 sm:max-w-2xl md:max-w-4xl md:gap-6 md:px-10 md:pt-8 md:pb-14">
        {children}
      </main>
      <StudentTabBar />
    </div>
  );
}
