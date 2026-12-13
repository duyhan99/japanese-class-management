import Link from 'next/link';

import { EmptyState } from '@/components/shared/empty-state';
import { Icon } from '@/components/shared/icon';
import { StudentHeader } from '@/components/shared/student-header';
import { ui } from '@/components/ui/styles';
import { classTone } from '@/features/classes/logic';
import { classToneBg } from '@/components/ui/styles';
import {
  monthWeeks,
  parseView,
  shiftAnchor,
  viewRange,
  type CalendarView,
} from '@/features/schedule/calendar';
import { MonthGrid, WeekGrid } from '@/features/schedule/components/calendar-views';
import { SessionLine } from '@/features/schedule/components/session-line';
import { groupBy, sessionState } from '@/features/schedule/logic';
import { getMySessions } from '@/features/schedule/student-queries';
import { avatarSrc } from '@/features/students/logic';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';
import { isLocalDate } from '@/features/classes/logic';
import {
  addLocalDays,
  formatLocalDate,
  isoWeekday,
  nowMs,
  parseLocalDate,
  toLocalDate,
  todayLocalDate,
  todayLongDate,
  weekdayVi,
} from '@/lib/time';

const t = vi.student.schedule;
const c = vi.schedule.teacher;
const AHEAD_DAYS = 56;
const BACK_DAYS = 30;

type StudentView = 'list' | CalendarView;
const VIEWS: readonly StudentView[] = ['list', 'week', 'month'];
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * Student "Lịch" tab (AC5.5): own classes' sessions. A list of the next 8 weeks
 * and the last 30 days, or a week with a time axis, or a month (13-Dec-2026).
 * The view and the day on screen live in the URL.
 */
export default async function StudentSchedulePage({
  searchParams,
}: {
  searchParams: Promise<Record<'view' | 'date', string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const today = todayLocalDate();
  const now = nowMs();
  const asked = first(sp.view);
  const view: StudentView = VIEWS.find((v) => v === asked) ?? 'list';
  const askedDate = first(sp.date);
  const anchor = askedDate && isLocalDate(askedDate) ? askedDate : today;
  const range =
    view === 'list'
      ? { from: addLocalDays(today, -BACK_DAYS), to: addLocalDays(today, AHEAD_DAYS) }
      : viewRange(parseView(view), anchor);

  const [user, mySessions] = await Promise.all([
    requireRole('student'),
    getMySessions(range.from, range.to),
  ]);
  const sessions = mySessions.map((s) => ({ ...s, state: sessionState(s, now) }));
  const multipleClasses = new Set(sessions.map((s) => s.classId)).size > 1;

  const line = (s: (typeof sessions)[number], showDate: boolean) => (
    <SessionLine
      startAt={s.startAt}
      endAt={s.endAt}
      originalStartAt={s.originalStartAt}
      state={s.state}
      cancelReason={s.cancelReason}
      topic={s.topic}
      locationName={s.locationAddress ? `${s.locationName} – ${s.locationAddress}` : s.locationName}
      locationMapUrl={s.locationMapUrl}
      meetingUrl={s.meetingUrl}
      classLabel={multipleClasses ? `${s.classCode} · ${s.className}` : undefined}
      showDate={showDate}
    />
  );

  /** One card per day, each with its sessions (the list view and the detail under the calendars). */
  const dayCards = (list: typeof sessions) => (
    <div className="grid gap-3 lg:grid-cols-2 lg:items-start">
      {groupBy(list, (s) => toLocalDate(s.startAt)).map(([day, items]) => (
        <div key={day} className={`${ui.card} flex gap-4 p-4 sm:p-5`}>
          <span
            aria-hidden="true"
            className={`flex w-14 flex-none flex-col items-center self-start rounded-control py-2 ${
              day === today ? 'bg-primary text-primary-foreground' : 'bg-brand-soft text-brand-ink'
            }`}
          >
            <b className="text-xl leading-none">{formatLocalDate(day).slice(0, 2)}</b>
            <span className="text-xs">{vi.schedule.weekdaysShort[isoWeekday(day)]}</span>
          </span>
          <div className="flex min-w-0 flex-1 flex-col">
            <h3 className={`font-bold ${day === today ? 'text-primary' : ''}`}>
              {weekdayVi(day)}, {formatLocalDate(day)}
              {day === today ? ` · ${c.today}` : ''}
            </h3>
            <ul className="divide-y divide-border">
              {items.map((s) => (
                <li key={s.id} id={`s-${s.id}`} className="scroll-mt-24">
                  {line(s, false)}
                </li>
              ))}
            </ul>
          </div>
        </div>
      ))}
    </div>
  );

  const header = (
    <>
      <StudentHeader
        eyebrow={todayLongDate()}
        ja={vi.ja.schedule}
        title={t.title}
        name={user.displayName}
        avatarSrc={avatarSrc(user.id, user.avatarPath)}
      />
      <p className="text-sm text-muted-foreground">{t.tz}</p>
    </>
  );

  const href = (o: { view?: StudentView; date?: string } = {}) => {
    const v = o.view ?? view;
    if (v === 'list') return '/s/schedule';
    return `/s/schedule?view=${v}&date=${o.date ?? anchor}`;
  };
  const viewSwitch = (
    <div
      role="group"
      aria-label={t.viewSwitch}
      className="inline-flex self-start rounded-full border border-input bg-background p-1"
    >
      {VIEWS.map((v) => (
        <Link
          key={v}
          href={href({ view: v })}
          aria-current={v === view ? 'page' : undefined}
          className={`inline-flex h-9 min-w-[4.5rem] items-center justify-center rounded-full px-3.5 text-sm font-semibold no-underline ${
            v === view ? 'bg-primary text-primary-foreground' : 'text-foreground'
          }`}
        >
          {v === 'list' ? t.viewList : v === 'week' ? t.viewWeek : t.viewMonth}
        </Link>
      ))}
    </div>
  );

  if (view === 'list') {
    const upcoming = sessions.filter((s) => Date.parse(s.endAt) > now);
    const past = sessions.filter((s) => Date.parse(s.endAt) <= now).reverse();
    return (
      <>
        {header}
        {viewSwitch}
        <section aria-labelledby="upcoming" className="flex flex-col gap-3">
          <h2 id="upcoming" className="text-lg font-bold">
            {t.upcoming}
          </h2>
          {upcoming.length === 0 ? (
            <section className={ui.card}>
              <EmptyState compact text={t.upcomingEmpty} />
            </section>
          ) : (
            dayCards(upcoming)
          )}
        </section>

        {past.length ? (
          <details className={`${ui.card} group`}>
            <summary className={ui.summary}>
              {t.past}
              <Icon name="chevronRight" size={18} className="transition group-open:rotate-90" />
            </summary>
            <ul className="divide-y divide-border px-5 pb-3 md:px-6">
              {past.map((s) => (
                <li key={s.id}>{line(s, true)}</li>
              ))}
            </ul>
          </details>
        ) : null}
      </>
    );
  }

  const calView = parseView(view);
  const { month, year } = parseLocalDate(anchor);
  const inPeriod =
    calView === 'month'
      ? sessions.filter((s) => parseLocalDate(toLocalDate(s.startAt)).month === month)
      : sessions;
  const byDay = new Map<string, typeof sessions>();
  for (const s of sessions) {
    const d = toLocalDate(s.startAt);
    byDay.set(d, [...(byDay.get(d) ?? []), s]);
  }
  const title =
    calView === 'month'
      ? c.monthTitle(month, year)
      : c.weekRange(formatLocalDate(range.from).slice(0, 5), formatLocalDate(range.to));
  const onToday =
    calView === 'week'
      ? range.from === viewRange('week', today).from
      : month === parseLocalDate(today).month && year === parseLocalDate(today).year;
  const legendClasses = [...new Map(sessions.map((s) => [s.classId, s])).values()];
  const sessionHref = (s: { id: string }) => `#s-${s.id}`;

  return (
    <>
      {header}
      {viewSwitch}
      <section className={`${ui.card} flex flex-col gap-4 p-4`}>
        <nav aria-label={title} className="flex flex-wrap items-center gap-2">
          <Link
            href={href({ date: shiftAnchor(calView, anchor, -1) })}
            aria-label={calView === 'week' ? c.prevWeek : c.prevMonth}
            className={ui.btnIcon}
          >
            <Icon name="chevronLeft" />
          </Link>
          <Link
            href={href({ date: shiftAnchor(calView, anchor, 1) })}
            aria-label={calView === 'week' ? c.nextWeek : c.nextMonth}
            className={ui.btnIcon}
          >
            <Icon name="chevronRight" />
          </Link>
          {onToday ? null : (
            <Link href={href({ date: today })} className={ui.btnSoft}>
              {c.thisWeek}
            </Link>
          )}
          <h2 className="px-1 text-lg font-bold tabular-nums">{title}</h2>
        </nav>

        {legendClasses.length ? (
          <ul className="flex flex-wrap gap-x-3.5 gap-y-1 text-[13px] text-muted-foreground">
            {legendClasses.map((s) => (
              <li key={s.classId} className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className={`size-3 rounded ${classToneBg[classTone(s.classCode)]}`}
                />
                {s.classCode} · {s.className}
              </li>
            ))}
            <li className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="size-3 rounded border border-dashed border-neutral bg-neutral-bg"
              />
              {c.legendCancelled}
            </li>
          </ul>
        ) : null}

        {calView === 'week' ? (
          // The grid needs width; on a phone the day cards below carry the week.
          <div className="hidden md:block">
            <WeekGrid
              days={Array.from({ length: 7 }, (_, i) => addLocalDays(range.from, i))}
              byDay={byDay}
              today={today}
              now={now}
              sessionHref={sessionHref}
            />
          </div>
        ) : (
          <MonthGrid
            weeks={monthWeeks(anchor)}
            month={month}
            byDay={byDay}
            today={today}
            now={now}
            weekHref={(date) => href({ view: 'week', date })}
            sessionHref={(s) => href({ view: 'week', date: toLocalDate(s.startAt) })}
          />
        )}
      </section>

      <section aria-labelledby="detail" className="flex flex-col gap-3">
        <h2 id="detail" className="text-lg font-bold">
          {t.detail}
        </h2>
        {inPeriod.length === 0 ? (
          <section className={ui.card}>
            <EmptyState compact text={calView === 'week' ? t.weekEmpty : t.monthEmpty} />
          </section>
        ) : (
          dayCards(inPeriod)
        )}
      </section>
    </>
  );
}
