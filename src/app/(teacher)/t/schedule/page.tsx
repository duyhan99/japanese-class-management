import Link from 'next/link';

import { EmptyState } from '@/components/shared/empty-state';
import { Icon } from '@/components/shared/icon';
import { Mochi } from '@/components/shared/mochi';
import { PageHeader } from '@/components/shared/page-header';
import { DialogButton } from '@/components/ui/dialog';
import { classToneBg, classToneBlock, ui } from '@/components/ui/styles';
import { classTone, isLocalDate, type ClassStatus } from '@/features/classes/logic';
import { listClasses } from '@/features/classes/queries';
import { BulkCancelForm } from '@/features/schedule/components/bulk-cancel-form';
import { sessionState } from '@/features/schedule/logic';
import { listSessions } from '@/features/schedule/queries';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';
import {
  addLocalDays,
  formatDateTime,
  formatLocalDate,
  formatTime,
  isoWeekday,
  mondayOf,
  nowMs,
  toLocalDate,
  todayLocalDate,
  weekdayVi,
  zonedToInstant,
} from '@/lib/time';

const t = vi.schedule.teacher;
const CANCELLABLE: readonly ClassStatus[] = ['draft', 'open', 'in_progress'];

/** Every class's sessions for one week (Mon–Sun, business time zone), as a 7-day grid. */
export default async function SchedulePage({
  searchParams,
}: {
  searchParams: Promise<{ week?: string | string[] }>;
}) {
  const raw = (await searchParams).week;
  const asked = Array.isArray(raw) ? raw[0] : raw;
  const today = todayLocalDate();
  const thisMonday = mondayOf(today);
  const monday = asked && isLocalDate(asked) ? mondayOf(asked) : thisMonday;
  const sunday = addLocalDays(monday, 6);
  const now = nowMs();

  const [, sessions, classes] = await Promise.all([
    requireRole('teacher'),
    listSessions(
      zonedToInstant(monday, '00:00').toISOString(),
      zonedToInstant(addLocalDays(monday, 7), '00:00').toISOString(),
    ),
    listClasses('current'),
  ]);
  const days = Array.from({ length: 7 }, (_, i) => addLocalDays(monday, i));
  const byDay = new Map<string, typeof sessions>();
  for (const s of sessions) {
    const d = toLocalDate(s.startAt);
    byDay.set(d, [...(byDay.get(d) ?? []), s]);
  }
  const weekClasses = [...new Map(sessions.map((s) => [s.classId, s])).values()];

  return (
    <>
      <PageHeader
        ja={vi.ja.schedule}
        title={t.title}
        intro={t.intro}
        actions={
          <nav
            aria-label={t.week(formatLocalDate(monday), formatLocalDate(sunday))}
            className="flex items-center gap-2"
          >
            <Link
              href={`/t/schedule?week=${addLocalDays(monday, -7)}`}
              aria-label={t.prev}
              className={ui.btnIcon}
            >
              <Icon name="chevronLeft" />
            </Link>
            <span className="min-w-44 text-center font-bold tabular-nums">
              {formatLocalDate(monday).slice(0, 5)} – {formatLocalDate(sunday)}
            </span>
            <Link
              href={`/t/schedule?week=${addLocalDays(monday, 7)}`}
              aria-label={t.next}
              className={ui.btnIcon}
            >
              <Icon name="chevronRight" />
            </Link>
            {monday === thisMonday ? null : (
              <Link href="/t/schedule" className={ui.btnSoft}>
                {t.thisWeek}
              </Link>
            )}
          </nav>
        }
      />

      <section
        aria-label={t.week(formatLocalDate(monday), formatLocalDate(sunday))}
        className={`${ui.card} flex flex-col gap-3 p-4`}
      >
        {weekClasses.length ? (
          <ul className="flex flex-wrap gap-x-3.5 gap-y-1 text-[13px] text-muted-foreground">
            {weekClasses.map((s) => (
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
          </ul>
        ) : null}
        {sessions.length === 0 ? <EmptyState compact text={t.empty} /> : null}
        {/* relative: the sr-only day labels are absolutely positioned and would
            otherwise escape this scroll box and widen the whole page on phones. */}
        <div className="relative overflow-x-auto">
          <ol className="grid min-w-[860px] grid-cols-7 gap-2">
            {days.map((day) => {
              const list = byDay.get(day) ?? [];
              const isToday = day === today;
              return (
                <li key={day} className="flex flex-col gap-2">
                  {/* Same two lines on every day: "today" is the highlight (and
                      read out to screen readers), never an extra line that would
                      push this column below the others. */}
                  <h2
                    className={`flex h-14 flex-col items-center justify-center rounded-control text-center text-[13px] leading-tight ${
                      isToday ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'
                    }`}
                  >
                    <span className="sr-only">
                      {weekdayVi(day)}, {formatLocalDate(day)}
                      {isToday ? `, ${t.today}` : ''}
                    </span>
                    <b
                      aria-hidden="true"
                      className={`text-[15px] ${isToday ? '' : 'text-foreground'}`}
                    >
                      {vi.schedule.weekdaysShort[isoWeekday(day)]}
                    </b>
                    <span aria-hidden="true" className="tabular-nums">
                      {formatLocalDate(day).slice(0, 5)}
                    </span>
                  </h2>
                  <ul
                    className={`flex min-h-72 flex-col gap-1.5 rounded-row bg-background p-1.5 ${
                      isToday ? 'ring-2 ring-brand ring-inset' : ''
                    }`}
                  >
                    {list.length === 0 ? (
                      <li className="sr-only">{t.noSessionDay}</li>
                    ) : (
                      list.map((s) => {
                        const state = sessionState(s, now);
                        const cancelled = state === 'cancelled';
                        return (
                          <li key={s.id}>
                            <Link
                              href={`/t/classes/${s.classId}`}
                              className={`flex flex-col gap-0.5 rounded-control p-2.5 text-[13px] no-underline ${
                                cancelled
                                  ? 'border border-dashed border-neutral bg-card text-neutral'
                                  : classToneBlock[classTone(s.classCode)]
                              }`}
                            >
                              <b className={cancelled ? 'line-through' : ''}>
                                {formatTime(s.startAt)}–{formatTime(s.endAt)}
                              </b>
                              <span>{s.className}</span>
                              {cancelled ? (
                                <span className="text-xs">
                                  {s.cancelReason
                                    ? vi.schedule.cancelledBecause(s.cancelReason)
                                    : vi.schedule.state.cancelled}
                                </span>
                              ) : (
                                <span className="text-xs">
                                  {[
                                    s.topic,
                                    state === 'done' ? `✓ ${vi.schedule.state.done}` : null,
                                    s.originalStartAt
                                      ? vi.schedule.rescheduledFrom(
                                          formatDateTime(s.originalStartAt),
                                        )
                                      : null,
                                  ]
                                    .filter(Boolean)
                                    .join(' · ') || s.locationName}
                                </span>
                              )}
                            </Link>
                          </li>
                        );
                      })
                    )}
                  </ul>
                </li>
              );
            })}
          </ol>
        </div>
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
