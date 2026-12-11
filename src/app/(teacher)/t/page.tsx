import Link from 'next/link';

import { Avatar } from '@/components/shared/avatar';
import { Badge } from '@/components/shared/badge';
import { EmptyState } from '@/components/shared/empty-state';
import { Icon } from '@/components/shared/icon';
import { callName } from '@/lib/names';
import { PageHeader } from '@/components/shared/page-header';
import { ProgressBar } from '@/components/shared/progress-bar';
import { StickerIcon } from '@/components/shared/sticker-icon';
import { ui } from '@/components/ui/styles';
import { GreetingBanner } from '@/features/dashboard/components/greeting-banner';
import { ATTENTION_LIMIT, attentionStudents, bannerState } from '@/features/dashboard/logic';
import { getAttentionData } from '@/features/dashboard/queries';
import { activeEnrollmentStats, countPendingRequests } from '@/features/enrollments/queries';
import { avatarSrc } from '@/features/students/logic';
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
  isoWeekday,
  localHour,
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
  const [user, pending, sessions, unsettled, monthRecords, stats, attentionData] =
    await Promise.all([
      requireRole('teacher'),
      countPendingRequests(),
      listSessions(
        zonedToInstant(today, '00:00').toISOString(),
        zonedToInstant(addLocalDays(today, 1), '00:00').toISOString(),
      ),
      listUnsettled(month),
      listMonth(month),
      activeEnrollmentStats(),
      getAttentionData(),
    ]);
  const owed = unsettled.filter((t) => isOutstanding(tuitionStatus(t, today))).length;
  const sum = totals(monthRecords.map((t) => ({ ...t, status: tuitionStatus(t, today) })));
  const attention = attentionStudents({
    nowMs: now,
    enrollments: attentionData.enrollments,
    assignments: attentionData.assignments,
    submissions: attentionData.submissions,
  });
  const period = dayPeriod(now);
  const d = vi.teacher.dashboard;
  const banner = bannerState({
    hour: localHour(now),
    weekday: isoWeekday(today),
    sessions: sessions
      .filter((s) => sessionState(s, now) !== 'cancelled')
      .map((s) => ({ startMs: Date.parse(s.startAt), endMs: Date.parse(s.endAt) })),
    nowMs: now,
    pendingRequests: pending,
    owedTuition: owed,
  });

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

      <GreetingBanner
        ja={vi.ja.greeting[period]}
        name={callName(user.displayName)}
        season={seasonOf(today)}
        state={banner}
      />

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
      {attention.length ? (
        <section className={`${ui.card} flex flex-col gap-1 p-5 md:p-6`}>
          <h2 className={ui.cardTitle}>{d.attention.heading}</h2>
          <p className="mb-2 text-[13px] text-muted-foreground">{d.attention.hint}</p>
          <ul className="flex flex-col divide-y divide-border">
            {attention.slice(0, ATTENTION_LIMIT).map((a) => {
              const st = attentionData.students.get(a.studentId);
              if (!st) return null;
              return (
                <li key={a.studentId}>
                  <Link
                    href={`/t/students/${a.studentId}`}
                    aria-label={d.attention.open(st.name)}
                    className={`${ui.row} px-2.5 py-3 text-foreground no-underline`}
                  >
                    <Avatar
                      name={st.name}
                      src={st.profileId ? avatarSrc(st.profileId, st.avatarPath) : null}
                      size="sm"
                    />
                    <span className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                      <span className="min-w-0 truncate text-sm font-bold">{st.name}</span>
                      <span className="flex flex-wrap gap-1.5">
                        {a.missed ? (
                          <Badge tone="danger" mark="!" label={d.attention.missed(a.missed)} />
                        ) : null}
                        {a.low ? <Badge tone="warning" mark="↓" label={d.attention.low} /> : null}
                      </span>
                    </span>
                    <Icon name="chevronRight" size={18} />
                  </Link>
                </li>
              );
            })}
          </ul>
          {attention.length > ATTENTION_LIMIT ? (
            <p className="px-2.5 pt-2 text-[13px] text-muted-foreground">
              {d.attention.more(attention.length - ATTENTION_LIMIT)}
            </p>
          ) : null}
        </section>
      ) : null}
    </>
  );
}
