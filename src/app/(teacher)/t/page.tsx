import Link from 'next/link';

import { ui } from '@/components/ui/styles';
import { countPendingRequests } from '@/features/enrollments/queries';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';
import { todayLongDate } from '@/lib/time';

export default async function TeacherDashboardPage() {
  const user = await requireRole('teacher');
  const pending = await countPendingRequests();
  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <div>
        <p className="text-sm text-muted-foreground">{todayLongDate()}</p>
        <h1 className="mt-1 text-3xl font-bold">{vi.teacher.dashboard.title}</h1>
      </div>
      <section className="flex flex-col gap-3 rounded-2xl bg-brand p-6">
        <p className="text-lg font-semibold text-foreground">
          {vi.teacher.dashboard.greeting(user.displayName)}
        </p>
        <p className="text-brand-ink">{vi.teacher.dashboard.upcoming}</p>
        <div className="flex flex-wrap gap-2">
          <Link href="/t/students" className={`${ui.btnPrimary} no-underline`}>
            {vi.teacher.dashboard.manageStudents}
          </Link>
          <Link href="/t/classes" className={`${ui.btnSecondary} no-underline`}>
            {vi.teacher.dashboard.manageClasses}
          </Link>
        </div>
      </section>
      <section className={`${ui.card} flex flex-wrap items-center justify-between gap-3 p-5`}>
        <p className={pending ? 'font-semibold' : 'text-muted-foreground'}>
          {vi.teacher.dashboard.pendingRequests(pending)}
        </p>
        {pending ? (
          <Link href="/t/requests" className={`${ui.btnSoft} no-underline`}>
            {vi.teacher.dashboard.reviewRequests}
          </Link>
        ) : null}
      </section>
    </div>
  );
}
