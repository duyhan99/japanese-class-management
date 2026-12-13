import Link from 'next/link';

import { EmptyState } from '@/components/shared/empty-state';
import { Icon } from '@/components/shared/icon';
import { Mochi } from '@/components/shared/mochi';
import { PageHeader } from '@/components/shared/page-header';
import { DialogButton } from '@/components/ui/dialog';
import { classToneBg, ui } from '@/components/ui/styles';
import { classTone, isLocalDate, type ClassStatus } from '@/features/classes/logic';
import { listClasses } from '@/features/classes/queries';
import { MonthGrid, WeekGrid } from '@/features/schedule/components/calendar-views';
import { BulkCancelForm } from '@/features/schedule/components/bulk-cancel-form';
import {
  monthWeeks,
  parseView,
  shiftAnchor,
  viewRange,
  type CalendarView,
} from '@/features/schedule/calendar';
import { sessionState } from '@/features/schedule/logic';
import { listSessions, type SessionItem } from '@/features/schedule/queries';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';
import {
  addLocalDays,
  formatLocalDate,
  nowMs,
  parseLocalDate,
  toLocalDate,
  todayLocalDate,
  zonedToInstant,
} from '@/lib/time';

const t = vi.schedule.teacher;
const CANCELLABLE: readonly ClassStatus[] = ['draft', 'open', 'in_progress'];

type Params = { view?: string; date?: string; week?: string; class?: string; cancelled?: string };
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * Every class's sessions as a week with a time axis, or as a month
 * (12-Dec-2026). The view, the day on screen and the filters live in the URL.
 */
export default async function SchedulePage({
  searchParams,
}: {
  searchParams: Promise<Record<keyof Params, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const view = parseView(first(sp.view));
  const today = todayLocalDate();
  const askedDate = first(sp.date) ?? first(sp.week);
  const anchor = askedDate && isLocalDate(askedDate) ? askedDate : today;
  const classFilter = first(sp.class) ?? '';
  const hideCancelled = first(sp.cancelled) === 'hide';
  const now = nowMs();
  const { from, to } = viewRange(view, anchor);

  const [, rawSessions, classes] = await Promise.all([
    requireRole('teacher'),
    listSessions(
      zonedToInstant(from, '00:00').toISOString(),
      zonedToInstant(addLocalDays(to, 1), '00:00').toISOString(),
    ),
    listClasses('current'),
  ]);
  const sessions = rawSessions.filter(
    (s) =>
      (!classFilter || s.classId === classFilter) &&
      !(hideCancelled && sessionState(s, now) === 'cancelled'),
  );
  const byDay = new Map<string, SessionItem[]>();
  for (const s of sessions) {
    const d = toLocalDate(s.startAt);
    byDay.set(d, [...(byDay.get(d) ?? []), s]);
  }
  const legendClasses = [...new Map(sessions.map((s) => [s.classId, s])).values()];
  const classOptions = [
    ...new Map([
      ...classes.map((c) => [c.id, `${c.code} · ${c.name}`] as const),
      ...rawSessions.map((s) => [s.classId, `${s.classCode} · ${s.className}`] as const),
    ]),
  ];

  const href = (o: { view?: CalendarView; date?: string } = {}) => {
    const q = new URLSearchParams();
    q.set('view', o.view ?? view);
    q.set('date', o.date ?? anchor);
    if (classFilter) q.set('class', classFilter);
    if (hideCancelled) q.set('cancelled', 'hide');
    return `/t/schedule?${q.toString()}`;
  };
  const { year, month } = parseLocalDate(anchor);
  const title =
    view === 'month'
      ? t.monthTitle(month, year)
      : t.weekRange(formatLocalDate(from).slice(0, 5), formatLocalDate(to));
  const onToday =
    view === 'week'
      ? from === viewRange('week', today).from
      : month === parseLocalDate(today).month && year === parseLocalDate(today).year;

  return (
    <>
      <PageHeader ja={vi.ja.schedule} title={t.title} intro={t.intro} />

      <section className={`${ui.card} flex flex-col gap-4 p-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav aria-label={title} className="flex flex-wrap items-center gap-2">
            <Link
              href={href({ date: shiftAnchor(view, anchor, -1) })}
              aria-label={view === 'week' ? t.prevWeek : t.prevMonth}
              className={ui.btnIcon}
            >
              <Icon name="chevronLeft" />
            </Link>
            <Link
              href={href({ date: shiftAnchor(view, anchor, 1) })}
              aria-label={view === 'week' ? t.nextWeek : t.nextMonth}
              className={ui.btnIcon}
            >
              <Icon name="chevronRight" />
            </Link>
            {onToday ? null : (
              <Link href={href({ date: today })} className={ui.btnSoft}>
                {t.thisWeek}
              </Link>
            )}
            <h2 className="px-1 text-lg font-bold tabular-nums">{title}</h2>
          </nav>
          <div
            role="group"
            aria-label={t.viewSwitch}
            className="inline-flex rounded-full border border-input bg-background p-1"
          >
            {(['month', 'week'] as const).map((v) => (
              <Link
                key={v}
                href={href({ view: v })}
                aria-current={v === view ? 'page' : undefined}
                className={`inline-flex h-9 min-w-20 items-center justify-center rounded-full px-4 text-sm font-semibold no-underline ${
                  v === view ? 'bg-primary text-primary-foreground' : 'text-foreground'
                }`}
              >
                {v === 'week' ? t.viewWeek : t.viewMonth}
              </Link>
            ))}
          </div>
        </div>

        <form action="/t/schedule" className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="view" value={view} />
          <input type="hidden" name="date" value={anchor} />
          <label className={`${ui.label} min-w-48 flex-1`}>
            {t.filterClass}
            <select name="class" defaultValue={classFilter} className={ui.input}>
              <option value="">{t.allClasses}</option>
              {classOptions.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              name="cancelled"
              value="hide"
              defaultChecked={hideCancelled}
              className="size-5 accent-[var(--primary)]"
            />
            {t.hideCancelled}
          </label>
          <button type="submit" className={ui.btnSecondary}>
            {t.apply}
          </button>
          {classFilter || hideCancelled ? (
            <Link href={`/t/schedule?view=${view}&date=${anchor}`} className={ui.btnSoft}>
              {t.clear}
            </Link>
          ) : null}
        </form>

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
              {t.legendCancelled}
            </li>
            {sessions.some((s) => s.originalStartAt) ? (
              <li className="inline-flex items-center gap-1.5">
                <span aria-hidden="true">↻</span>
                {t.legendMoved}
              </li>
            ) : null}
          </ul>
        ) : null}
        {sessions.length === 0 ? <EmptyState compact text={t.empty} /> : null}

        {view === 'week' ? (
          <WeekGrid
            days={Array.from({ length: 7 }, (_, i) => addLocalDays(from, i))}
            byDay={byDay}
            today={today}
            now={now}
            sessionHref={(s) => `/t/classes/${s.classId}`}
          />
        ) : (
          <MonthGrid
            weeks={monthWeeks(anchor)}
            month={month}
            byDay={byDay}
            today={today}
            now={now}
            weekHref={(date) => href({ view: 'week', date })}
            sessionHref={(s) => `/t/classes/${s.classId}`}
          />
        )}
      </section>

      <aside className={`${ui.cardTip} flex items-center gap-4 p-4 md:px-6`}>
        {sessions.length ? <Mochi className="w-14 flex-none" /> : null}
        <p className="text-sm">{t.tip}</p>
      </aside>

      <DialogButton
        className={`${ui.card} ${ui.summary} w-full text-left`}
        title={vi.schedule.bulk.heading}
        label={
          <>
            {t.bulkToggle}
            <Icon name="chevronRight" size={18} />
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">{vi.schedule.bulk.intro}</p>
          <BulkCancelForm
            today={today}
            classes={classes
              .filter((c) => CANCELLABLE.includes(c.status))
              .map((c) => ({ id: c.id, label: `${c.code} · ${c.name}` }))}
          />
        </div>
      </DialogButton>
    </>
  );
}
