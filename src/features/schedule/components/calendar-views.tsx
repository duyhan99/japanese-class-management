import Link from 'next/link';

import { classToneBlock } from '@/components/ui/styles';
import { classTone } from '@/features/classes/logic';
import { vi } from '@/lib/i18n/vi';
import {
  formatDateTime,
  formatLocalDate,
  formatTime,
  isoWeekday,
  parseLocalDate,
  weekdayVi,
} from '@/lib/time';

import { ROWS_PER_HOUR, dayTotals, hourRange, rowOf, rowSpan } from '../calendar';
import { minutesOf, sessionState } from '../logic';
import type { SessionItem } from '../queries';

/** What the grids need of a session: the teacher's `SessionItem` and the student's `MySession` both fit. */
export type CalendarSession = Pick<
  SessionItem,
  | 'id'
  | 'classId'
  | 'classCode'
  | 'className'
  | 'startAt'
  | 'endAt'
  | 'originalStartAt'
  | 'cancelReason'
  | 'topic'
  | 'locationName'
  | 'status'
>;

const t = vi.schedule.teacher;

const minutesAt = (iso: string) => minutesOf(formatTime(iso)) ?? 0;
const span = (s: CalendarSession) => ({
  startMin: minutesAt(s.startAt),
  endMin: minutesAt(s.endAt),
});
const dayNumber = (day: string) => parseLocalDate(day).day;

const blockClass = (s: CalendarSession, cancelled: boolean) =>
  cancelled
    ? 'border border-dashed border-neutral bg-card text-neutral'
    : classToneBlock[classTone(s.classCode)];

/**
 * Week with a time axis: hours down the left, one column per day, each session
 * a block at its start time that is as tall as it lasts (15 minutes per row).
 * Rows and columns are picked from a fixed set of classes (see globals.css):
 * the CSP allows no inline styles.
 */
export function WeekGrid({
  days,
  byDay,
  today,
  now,
  sessionHref,
}: {
  days: string[];
  byDay: Map<string, CalendarSession[]>;
  today: string;
  now: number;
  sessionHref: (s: CalendarSession) => string;
}) {
  const all = days.flatMap((d) => byDay.get(d) ?? []);
  const { startHour, endHour } = hourRange(all.map(span));
  const hours = Array.from({ length: endHour - startHour }, (_, i) => startHour + i);
  const totalRows = hours.length * ROWS_PER_HOUR;
  const cols = 'grid grid-cols-[3.25rem_repeat(7,minmax(0,1fr))]';
  const nowRow = rowOf(minutesAt(new Date(now).toISOString()), startHour);

  return (
    // relative: keeps absolutely positioned screen-reader text inside the scroll box.
    <div className="relative overflow-x-auto rounded-row border border-border">
      <div className="min-w-[720px]">
        <div className={`${cols} border-b border-border bg-card`}>
          <div />
          {days.map((day) => {
            const list = (byDay.get(day) ?? []).filter((s) => sessionState(s, now) !== 'cancelled');
            const totals = dayTotals(list.map(span));
            const isToday = day === today;
            return (
              <div
                key={day}
                className="flex flex-col items-center gap-0.5 border-l border-border px-1 py-2 text-center"
              >
                <span className="sr-only">
                  {weekdayVi(day)}, {formatLocalDate(day)}
                  {isToday ? `, ${t.today}` : ''}
                </span>
                <span
                  aria-hidden="true"
                  className="text-[11px] font-semibold text-muted-foreground"
                >
                  {vi.schedule.weekdaysShort[isoWeekday(day)]}
                </span>
                <b
                  aria-hidden="true"
                  className={`grid size-8 place-items-center rounded-full text-base tabular-nums ${
                    isToday ? 'bg-primary text-primary-foreground' : ''
                  }`}
                >
                  {dayNumber(day)}
                </b>
                <span aria-hidden="true" className="text-[11px] text-muted-foreground">
                  {t.dayTotal(totals.count, totals.hours)}
                </span>
              </div>
            );
          })}
        </div>

        <div className={`${cols} auto-rows-[14px]`}>
          {hours.map((h) => (
            <div
              key={h}
              className={`col-start-1 row-start-${rowOf(h * 60, startHour)} row-span-${ROWS_PER_HOUR} pr-2 text-right text-[11px] text-muted-foreground tabular-nums`}
            >
              {t.hour(h)}
            </div>
          ))}
          {days.map((day, i) => (
            <div
              key={day}
              aria-hidden="true"
              className={`col-start-${i + 2} row-start-1 row-span-${totalRows} cal-lines border-l border-border ${
                day === today ? 'bg-brand-soft/50' : ''
              }`}
            />
          ))}
          {days.map((day, i) => {
            const list = byDay.get(day) ?? [];
            if (list.length === 0)
              return (
                <span key={day} className="sr-only">
                  {t.noSessionDay}
                </span>
              );
            return list.map((s) => {
              const { startMin, endMin } = span(s);
              const rows = rowSpan(startMin, endMin);
              const cancelled = sessionState(s, now) === 'cancelled';
              return (
                <Link
                  key={s.id}
                  href={sessionHref(s)}
                  className={`col-start-${i + 2} row-start-${rowOf(startMin, startHour)} row-span-${rows} z-10 m-px flex min-w-0 flex-col gap-0.5 overflow-hidden rounded-control p-1.5 text-[12px] leading-tight no-underline ${blockClass(s, cancelled)}`}
                >
                  <b className={cancelled ? 'line-through' : ''}>
                    {s.originalStartAt ? '↻ ' : ''}
                    {formatTime(s.startAt)}–{formatTime(s.endAt)}
                  </b>
                  <span className="truncate font-medium">{s.className}</span>
                  {rows >= 5 ? (
                    <span className="line-clamp-2 text-[11px]">
                      {cancelled
                        ? s.cancelReason
                          ? vi.schedule.cancelledBecause(s.cancelReason)
                          : vi.schedule.state.cancelled
                        : [
                            s.topic,
                            s.originalStartAt
                              ? vi.schedule.rescheduledFrom(formatDateTime(s.originalStartAt))
                              : null,
                          ]
                            .filter(Boolean)
                            .join(' · ') || s.locationName}
                    </span>
                  ) : null}
                </Link>
              );
            });
          })}
          {days.includes(today) && nowRow >= 1 && nowRow <= totalRows ? (
            <div
              aria-hidden="true"
              className={`col-start-${days.indexOf(today) + 2} row-start-${nowRow} z-20 self-start border-t-2 border-danger`}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}

const MAX_CHIPS = 3;

/** Month: a grid of days, each with up to three session chips and "+N nữa". */
export function MonthGrid({
  weeks,
  month,
  byDay,
  today,
  now,
  weekHref,
  sessionHref,
}: {
  weeks: string[][];
  month: number;
  byDay: Map<string, CalendarSession[]>;
  today: string;
  now: number;
  weekHref: (date: string) => string;
  sessionHref: (s: CalendarSession) => string;
}) {
  return (
    <div className="relative overflow-x-auto rounded-row border border-border">
      <div className="min-w-[300px]">
        <ol className="grid grid-cols-7 border-b border-border bg-card" aria-hidden="true">
          {[1, 2, 3, 4, 5, 6, 7].map((d) => (
            <li
              key={d}
              className="py-2 text-center text-[11px] font-semibold text-muted-foreground uppercase"
            >
              {vi.schedule.weekdaysShort[d]}
            </li>
          ))}
        </ol>
        {weeks.map((week) => (
          <ol key={week[0]} className="grid grid-cols-7 border-b border-border last:border-b-0">
            {week.map((day) => {
              const list = byDay.get(day) ?? [];
              const inMonth = parseLocalDate(day).month === month;
              const isToday = day === today;
              const shown = list.slice(0, MAX_CHIPS);
              return (
                <li
                  key={day}
                  className={`flex min-h-24 min-w-0 flex-col gap-1 border-l border-border p-1 first:border-l-0 sm:min-h-28 sm:p-1.5 ${
                    isToday ? 'bg-brand-soft/60' : inMonth ? '' : 'bg-background'
                  }`}
                >
                  <Link
                    href={weekHref(day)}
                    aria-label={t.openWeek(formatLocalDate(day))}
                    className={`grid size-7 place-items-center self-end rounded-full text-[13px] font-semibold no-underline tabular-nums ${
                      isToday
                        ? 'bg-primary text-primary-foreground'
                        : inMonth
                          ? 'text-foreground'
                          : 'text-muted-foreground'
                    }`}
                  >
                    {dayNumber(day)}
                  </Link>
                  {shown.map((s) => {
                    const cancelled = sessionState(s, now) === 'cancelled';
                    return (
                      <Link
                        key={s.id}
                        href={sessionHref(s)}
                        title={`${formatTime(s.startAt)} ${s.className}`}
                        className={`flex min-w-0 items-center gap-1 rounded px-1 py-0.5 text-[11px] leading-tight no-underline ${blockClass(s, cancelled)}`}
                      >
                        <b className={`flex-none tabular-nums ${cancelled ? 'line-through' : ''}`}>
                          {formatTime(s.startAt)}
                        </b>
                        <span className="hidden truncate md:inline">{s.className}</span>
                      </Link>
                    );
                  })}
                  {list.length > MAX_CHIPS ? (
                    <Link
                      href={weekHref(day)}
                      className="px-1 text-[11px] font-semibold text-primary no-underline"
                    >
                      {t.more(list.length - MAX_CHIPS)}
                    </Link>
                  ) : null}
                </li>
              );
            })}
          </ol>
        ))}
      </div>
    </div>
  );
}

/**
 * The week as one card per day with sessions, for phones: the time-axis grid is
 * 720px wide, so below `md` the teacher gets this list instead (the student
 * schedule does the same). Each row opens the class, like a block in the grid.
 */
export function WeekDayList({
  days,
  byDay,
  today,
  now,
  sessionHref,
}: {
  days: string[];
  byDay: Map<string, CalendarSession[]>;
  today: string;
  now: number;
  sessionHref: (s: CalendarSession) => string;
}) {
  const withSessions = days.filter((d) => (byDay.get(d) ?? []).length > 0);
  if (withSessions.length === 0) return null;
  return (
    <ol className="flex flex-col gap-3">
      {withSessions.map((day) => {
        const list = byDay.get(day) ?? [];
        const totals = dayTotals(list.map(span));
        const isToday = day === today;
        return (
          <li key={day} className="rounded-card border border-border bg-card p-3">
            <div className="flex items-center gap-3 px-1 pb-2">
              <span
                aria-hidden="true"
                className={`flex w-12 flex-none flex-col items-center rounded-control py-1.5 ${
                  isToday ? 'bg-primary text-primary-foreground' : 'bg-brand-soft text-brand-ink'
                }`}
              >
                <b className="text-lg leading-none">{dayNumber(day)}</b>
                <span className="text-xs">{vi.schedule.weekdaysShort[isoWeekday(day)]}</span>
              </span>
              <div className="min-w-0">
                <h3 className={`font-bold ${isToday ? 'text-primary' : ''}`}>
                  {weekdayVi(day)}, {formatLocalDate(day)}
                  {isToday ? ` · ${t.today}` : ''}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {t.dayTotal(totals.count, totals.hours)}
                </p>
              </div>
            </div>
            <ul className="flex flex-col gap-1.5">
              {list.map((s) => {
                const cancelled = sessionState(s, now) === 'cancelled';
                const note = cancelled
                  ? s.cancelReason
                    ? vi.schedule.cancelledBecause(s.cancelReason)
                    : vi.schedule.state.cancelled
                  : [
                      s.topic,
                      s.originalStartAt
                        ? vi.schedule.rescheduledFrom(formatDateTime(s.originalStartAt))
                        : null,
                      s.locationName,
                    ]
                      .filter(Boolean)
                      .join(' · ');
                return (
                  <li key={s.id}>
                    <Link
                      href={sessionHref(s)}
                      className={`flex min-h-11 flex-col gap-0.5 rounded-control px-3 py-2 no-underline ${blockClass(s, cancelled)}`}
                    >
                      <b className={`tabular-nums ${cancelled ? 'line-through' : ''}`}>
                        {s.originalStartAt ? '↻ ' : ''}
                        {formatTime(s.startAt)}–{formatTime(s.endAt)}
                      </b>
                      <span className="truncate text-sm font-medium">{s.className}</span>
                      {note ? <span className="line-clamp-2 text-xs">{note}</span> : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </li>
        );
      })}
    </ol>
  );
}
