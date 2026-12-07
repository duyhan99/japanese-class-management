import { EmptyState } from '@/components/shared/empty-state';
import { Icon } from '@/components/shared/icon';
import { StudentHeader } from '@/components/shared/student-header';
import { ui } from '@/components/ui/styles';
import { SessionLine } from '@/features/schedule/components/session-line';
import { groupBy, sessionState } from '@/features/schedule/logic';
import { getMySessions } from '@/features/schedule/student-queries';
import { avatarSrc } from '@/features/students/logic';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';
import {
  addLocalDays,
  formatLocalDate,
  isoWeekday,
  nowMs,
  toLocalDate,
  todayLocalDate,
  todayLongDate,
  weekdayVi,
} from '@/lib/time';

const t = vi.student.schedule;
const AHEAD_DAYS = 56;
const BACK_DAYS = 30;

/** Student "Lịch" tab (AC5.5): own classes' sessions, next 8 weeks and the last 30 days. */
export default async function StudentSchedulePage() {
  const today = todayLocalDate();
  const now = nowMs();
  const [user, mySessions] = await Promise.all([
    requireRole('student'),
    getMySessions(addLocalDays(today, -BACK_DAYS), addLocalDays(today, AHEAD_DAYS)),
  ]);
  const sessions = mySessions.map((s) => ({ ...s, state: sessionState(s, now) }));
  const upcoming = sessions.filter((s) => Date.parse(s.endAt) > now);
  const past = sessions.filter((s) => Date.parse(s.endAt) <= now).reverse();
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

  return (
    <>
      <StudentHeader
        eyebrow={todayLongDate()}
        ja={vi.ja.schedule}
        title={t.title}
        name={user.displayName}
        avatarSrc={avatarSrc(user.id, user.avatarPath)}
      />
      <p className="text-sm text-muted-foreground">{t.tz}</p>

      <section aria-labelledby="upcoming" className="flex flex-col gap-3">
        <h2 id="upcoming" className="text-lg font-bold">
          {t.upcoming}
        </h2>
        {upcoming.length === 0 ? (
          <section className={ui.card}>
            <EmptyState compact text={t.upcomingEmpty} />
          </section>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2 lg:items-start">
            {groupBy(upcoming, (s) => toLocalDate(s.startAt)).map(([day, list]) => (
              <div key={day} className={`${ui.card} flex gap-4 p-4 sm:p-5`}>
                <span
                  aria-hidden="true"
                  className={`flex w-14 flex-none flex-col items-center self-start rounded-control py-2 ${
                    day === today
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-brand-soft text-brand-ink'
                  }`}
                >
                  <b className="text-xl leading-none">{formatLocalDate(day).slice(0, 2)}</b>
                  <span className="text-xs">{vi.schedule.weekdaysShort[isoWeekday(day)]}</span>
                </span>
                <div className="flex min-w-0 flex-1 flex-col">
                  <h3 className={`font-bold ${day === today ? 'text-primary' : ''}`}>
                    {weekdayVi(day)}, {formatLocalDate(day)}
                    {day === today ? ` · ${vi.schedule.teacher.today}` : ''}
                  </h3>
                  <ul className="divide-y divide-border">
                    {list.map((s) => (
                      <li key={s.id}>{line(s, false)}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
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
