import Link from 'next/link';

import { ui } from '@/components/ui/styles';
import { isLocalDate, type ClassStatus } from '@/features/classes/logic';
import { listClasses } from '@/features/classes/queries';
import { BulkCancelForm } from '@/features/schedule/components/bulk-cancel-form';
import { SessionLine } from '@/features/schedule/components/session-line';
import { groupBy, sessionState } from '@/features/schedule/logic';
import { listSessions } from '@/features/schedule/queries';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';
import {
  addLocalDays,
  formatLocalDate,
  mondayOf,
  nowMs,
  toLocalDate,
  todayLocalDate,
  weekdayVi,
  zonedToInstant,
} from '@/lib/time';

const t = vi.schedule.teacher;
const CANCELLABLE: readonly ClassStatus[] = ['draft', 'open', 'in_progress'];

/** Every class's sessions for one week (Mon–Sun, business time zone). */
export default async function SchedulePage({
  searchParams,
}: {
  searchParams: Promise<{ week?: string | string[] }>;
}) {
  await requireRole('teacher');
  const raw = (await searchParams).week;
  const asked = Array.isArray(raw) ? raw[0] : raw;
  const today = todayLocalDate();
  const thisMonday = mondayOf(today);
  const monday = asked && isLocalDate(asked) ? mondayOf(asked) : thisMonday;
  const sunday = addLocalDays(monday, 6);
  const now = nowMs();

  const [sessions, classes] = await Promise.all([
    listSessions(
      zonedToInstant(monday, '00:00').toISOString(),
      zonedToInstant(addLocalDays(monday, 7), '00:00').toISOString(),
    ),
    listClasses('current'),
  ]);
  const days = groupBy(sessions, (s) => toLocalDate(s.startAt));

  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">{t.title}</h1>
        <p className="max-w-2xl text-muted-foreground">{t.intro}</p>
      </div>

      <section className={`${ui.card} flex flex-col gap-4 p-5 md:p-6`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">
            {t.week(formatLocalDate(monday), formatLocalDate(sunday))}
          </h2>
          <nav className="flex flex-wrap gap-2">
            <Link
              href={`/t/schedule?week=${addLocalDays(monday, -7)}`}
              className={`${ui.btnSecondary} h-9 no-underline`}
            >
              {t.prev}
            </Link>
            {monday === thisMonday ? null : (
              <Link href="/t/schedule" className={`${ui.btnSoft} h-9 no-underline`}>
                {t.thisWeek}
              </Link>
            )}
            <Link
              href={`/t/schedule?week=${addLocalDays(monday, 7)}`}
              className={`${ui.btnSecondary} h-9 no-underline`}
            >
              {t.next}
            </Link>
          </nav>
        </div>
        {days.length === 0 ? (
          <p className="text-muted-foreground">{t.empty}</p>
        ) : (
          days.map(([day, list]) => (
            <div key={day} className="flex flex-col">
              <h3 className={`font-bold ${day === today ? 'text-primary' : ''}`}>
                {weekdayVi(day)}, {formatLocalDate(day)}
              </h3>
              <ul className="divide-y divide-border">
                {list.map((s) => (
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
            </div>
          ))
        )}
      </section>

      <section className={`${ui.card} flex flex-col gap-3 p-5 md:p-6`}>
        <h2 className="text-lg font-bold">{vi.schedule.bulk.heading}</h2>
        <p className="text-sm text-muted-foreground">{vi.schedule.bulk.intro}</p>
        <BulkCancelForm
          today={today}
          classes={classes
            .filter((c) => CANCELLABLE.includes(c.status))
            .map((c) => ({ id: c.id, label: `${c.code} · ${c.name}` }))}
        />
      </section>
    </div>
  );
}
