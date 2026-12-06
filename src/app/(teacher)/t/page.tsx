import Link from 'next/link';

import { ui } from '@/components/ui/styles';
import { activeEnrollmentStats, countPendingRequests } from '@/features/enrollments/queries';
import { SessionLine } from '@/features/schedule/components/session-line';
import { sessionState } from '@/features/schedule/logic';
import { listSessions } from '@/features/schedule/queries';
import { isOutstanding, totals, tuitionStatus } from '@/features/tuition/logic';
import { listMonth, listUnsettled } from '@/features/tuition/queries';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';
import { formatVnd } from '@/lib/money';
import {
  addLocalDays,
  currentBillingMonth,
  formatBillingMonth,
  nowMs,
  todayLocalDate,
  todayLongDate,
  zonedToInstant,
} from '@/lib/time';

export default async function TeacherDashboardPage() {
  const today = todayLocalDate();
  const now = nowMs();
  const month = currentBillingMonth();
  const [user, pending, sessions, unsettled, monthRecords, stats] = await Promise.all([
    requireRole('teacher'),
    countPendingRequests(),
    listSessions(
      zonedToInstant(today, '00:00').toISOString(),
      zonedToInstant(addLocalDays(today, 1), '00:00').toISOString(),
    ),
    listUnsettled(month),
    listMonth(month),
    activeEnrollmentStats(),
  ]);
  const owed = unsettled.filter((t) => isOutstanding(tuitionStatus(t, today))).length;
  const sum = totals(monthRecords.map((t) => ({ ...t, status: tuitionStatus(t, today) })));
  const d = vi.teacher.dashboard;
  const tiles = [
    { label: d.stats.students, value: String(stats.students), sub: null, href: '/t/students' },
    { label: d.stats.classes, value: String(stats.classes), sub: null, href: '/t/classes' },
    {
      label: d.stats.paid(formatBillingMonth(month)),
      value: formatVnd(sum.paid),
      sub: d.stats.due(formatVnd(sum.due)),
      href: '/t/tuition',
    },
  ];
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
      <ul className="grid gap-3 sm:grid-cols-3">
        {tiles.map((x) => (
          <li key={x.href}>
            <Link
              href={x.href}
              className={`${ui.card} flex h-full flex-col gap-1 p-5 text-foreground no-underline hover:bg-brand-soft`}
            >
              <span className="text-sm text-muted-foreground">{x.label}</span>
              <span className="text-2xl font-bold tabular-nums">{x.value}</span>
              {x.sub ? <span className="text-sm text-muted-foreground">{x.sub}</span> : null}
            </Link>
          </li>
        ))}
      </ul>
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
