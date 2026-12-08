import Link from 'next/link';

import { EmptyState } from '@/components/shared/empty-state';
import { Icon } from '@/components/shared/icon';
import { Mochi } from '@/components/shared/mochi';
import { callName } from '@/lib/names';
import { PageHeader } from '@/components/shared/page-header';
import { ProgressBar } from '@/components/shared/progress-bar';
import { BannerScene } from '@/components/shared/scene';
import { StickerIcon } from '@/components/shared/sticker-icon';
import { ui } from '@/components/ui/styles';
import { activeEnrollmentStats, countPendingRequests } from '@/features/enrollments/queries';
import { SessionBlock } from '@/features/schedule/components/session-block';
import { sessionState } from '@/features/schedule/logic';
import { listSessions } from '@/features/schedule/queries';
import { isOutstanding, totals, tuitionStatus } from '@/features/tuition/logic';
import { listMonth, listUnsettled } from '@/features/tuition/queries';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';
import { seasonOf } from '@/lib/season';
import { formatVnd } from '@/lib/money';
import {
  addLocalDays,
  currentBillingMonth,
  dayPeriod,
  formatBillingMonth,
  nowMs,
  todayLocalDate,
  todayLongDate,
  weekdayJa,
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
  const period = dayPeriod(now);
  const teaching = sessions.filter((s) => sessionState(s, now) !== 'cancelled').length;
  const d = vi.teacher.dashboard;

  const todo = [
    pending
      ? {
          href: '/t/requests',
          count: pending,
          title: d.todo.requests(pending),
          sub: d.todo.requestsSub,
          tone: 'bg-warning-bg text-warning',
        }
      : null,
    owed
      ? {
          href: '/t/tuition',
          count: owed,
          title: d.todo.tuition(owed),
          sub: d.todo.tuitionSub,
          tone: 'bg-danger-bg text-danger',
        }
      : null,
  ].filter((x) => x !== null);

  return (
    <>
      <PageHeader
        eyebrow={
          <>
            {todayLongDate()}
            <span aria-hidden="true">·</span>
            <span lang="ja" aria-hidden="true" className="font-jp">
              {weekdayJa(today)}
            </span>
          </>
        }
        title={d.title}
        actions={
          <>
            <Link href="/t/schedule" className={ui.btnSecondary}>
              <Icon name="calendar" size={18} />
              {d.openSchedule}
            </Link>
            <Link href="/t/students/new" className={ui.btnPrimary}>
              <Icon name="plus" size={18} />
              {vi.students.add}
            </Link>
          </>
        }
      />

      <section className="relative min-h-55 overflow-hidden rounded-[26px] bg-brand">
        <BannerScene season={seasonOf(today)} />
        <div className="absolute right-32 bottom-4 hidden lg:block">
          <Mochi wave className="w-25" />
        </div>
        <div className="relative m-4 flex max-w-[470px] flex-col gap-2 rounded-card bg-card px-6 py-5.5 shadow-float md:m-6">
          <span lang="ja" aria-hidden="true" className={ui.eyebrowJa}>
            {vi.ja.greeting[period]}
          </span>
          <h2 className="text-2xl font-bold">{d.hello(callName(user.displayName))}</h2>
          <p className="text-[15px] text-muted-foreground">{d.summary(teaching, pending, owed)}</p>
        </div>
      </section>

      <ul className="stagger grid gap-4 sm:grid-cols-3">
        <li>
          <Link href="/t/students" className={`${ui.cardLink} flex h-full flex-col gap-2 p-6`}>
            <StickerIcon name="students" tone="brand" tilt={0} />
            <span className="text-sm font-medium text-muted-foreground">{d.stats.students}</span>
            <span className="text-[1.875rem] leading-[1.1] font-bold tabular-nums">
              {stats.students}
            </span>
          </Link>
        </li>
        <li>
          <Link href="/t/classes" className={`${ui.cardLink} flex h-full flex-col gap-2 p-6`}>
            <StickerIcon name="book" tone="sky" tilt={1} />
            <span className="text-sm font-medium text-muted-foreground">{d.stats.classes}</span>
            <span className="text-[1.875rem] leading-[1.1] font-bold tabular-nums">
              {stats.classes}
            </span>
          </Link>
        </li>
        <li>
          <Link href="/t/tuition" className={`${ui.cardLink} flex h-full flex-col gap-2 p-6`}>
            <StickerIcon name="wallet" tone="cream" tilt={2} />
            <span className="text-sm font-medium text-muted-foreground">
              {d.stats.paid(formatBillingMonth(month))}
            </span>
            <span className="text-[1.875rem] leading-[1.1] font-bold tabular-nums">
              {formatVnd(sum.paid)}
            </span>
            <ProgressBar value={Number(sum.paid)} max={Number(sum.due)} />
            <span className="text-[13px] text-muted-foreground">
              {d.stats.due(formatVnd(sum.due))}
            </span>
          </Link>
        </li>
      </ul>

      <div className="flex flex-wrap items-start gap-4">
        <section className={`${ui.card} ${ui.cardBody} flex-[3_1_440px]`}>
          <div className="flex items-center justify-between gap-3">
            <h2 className={ui.cardTitle}>{d.today}</h2>
            <Link href="/t/schedule" className={ui.btnSoft}>
              {d.openSchedule}
            </Link>
          </div>
          {sessions.length ? (
            <ul className="flex flex-col gap-2.5">
              {sessions.map((s) => (
                <li key={s.id}>
                  <SessionBlock
                    startAt={s.startAt}
                    endAt={s.endAt}
                    originalStartAt={s.originalStartAt}
                    state={sessionState(s, now)}
                    cancelReason={s.cancelReason}
                    topic={s.topic}
                    locationName={s.locationName}
                    classCode={s.classCode}
                    className={s.className}
                    classHref={`/t/classes/${s.classId}`}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState compact text={d.todayEmpty} />
          )}
        </section>

        <section className={`${ui.card} flex flex-[2_1_300px] flex-col gap-1 p-5 md:p-6`}>
          <h2 className={`${ui.cardTitle} mb-2`}>{d.todo.heading}</h2>
          {todo.length ? (
            <ul className="flex flex-col divide-y divide-border">
              {todo.map((x) => (
                <li key={x.href}>
                  <Link
                    href={x.href}
                    className={`${ui.row} px-2.5 py-3 text-foreground no-underline`}
                  >
                    <span
                      aria-hidden="true"
                      className={`grid size-10 flex-none place-items-center rounded-full font-bold shadow-sticker ${x.tone}`}
                    >
                      {x.count}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-sm font-bold">{x.title}</span>
                      <span className="text-[13px] text-muted-foreground">{x.sub}</span>
                    </span>
                    <Icon name="chevronRight" size={18} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState compact mood="happy" text={d.todo.none} />
          )}
        </section>
      </div>
    </>
  );
}
