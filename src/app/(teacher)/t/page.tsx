import Link from 'next/link';

import { ui } from '@/components/ui/styles';
import { countPendingRequests } from '@/features/enrollments/queries';
import { SessionLine } from '@/features/schedule/components/session-line';
import { sessionState } from '@/features/schedule/logic';
import { listSessions } from '@/features/schedule/queries';
import { isOutstanding, tuitionStatus } from '@/features/tuition/logic';
import { listUnsettled } from '@/features/tuition/queries';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';
import {
  addLocalDays,
  currentBillingMonth,
  nowMs,
  todayLocalDate,
  todayLongDate,
  zonedToInstant,
} from '@/lib/time';

export default async function TeacherDashboardPage() {
  const user = await requireRole('teacher');
  const today = todayLocalDate();
  const now = nowMs();
  const [pending, sessions, unsettled] = await Promise.all([
    countPendingRequests(),
    listSessions(
      zonedToInstant(today, '00:00').toISOString(),
      zonedToInstant(addLocalDays(today, 1), '00:00').toISOString(),
    ),
    listUnsettled(currentBillingMonth()),
  ]);
  const owed = unsettled.filter((t) => isOutstanding(tuitionStatus(t, today))).length;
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
      <section className={`${ui.card} flex flex-col gap-2 p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold">{vi.teacher.dashboard.today}</h2>
          <Link href="/t/schedule" className={`${ui.btnSoft} no-underline`}>
            {vi.teacher.dashboard.openSchedule}
          </Link>
        </div>
        {sessions.length ? (
          <ul className="divide-y divide-border">
            {sessions.map((s) => (
              <li key={s.id}>
                <SessionLine
                  startAt={s.startAt}
                  endAt={s.endAt}
                  originalStartAt={s.originalStartAt}
                  state={sessionState(s, now)}
                  cancelReason={s.cancelReason}
                  topic={s.topic}
                  locationName={s.locationName}
                  locationMapUrl={s.locationMapUrl}
                  classLabel={`${s.classCode} · ${s.className}`}
                  classHref={`/t/classes/${s.classId}`}
                  showDate={false}
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">{vi.teacher.dashboard.todayEmpty}</p>
        )}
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
      <section className={`${ui.card} flex flex-wrap items-center justify-between gap-3 p-5`}>
        <p className={owed ? 'font-semibold' : 'text-muted-foreground'}>
          {vi.teacher.dashboard.outstanding(owed)}
        </p>
        <Link href="/t/tuition" className={`${ui.btnSoft} no-underline`}>
          {vi.teacher.dashboard.seeTuition}
        </Link>
      </section>
    </div>
  );
}
