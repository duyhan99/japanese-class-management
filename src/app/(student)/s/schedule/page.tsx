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
      classLabel={multipleClasses ? `${s.classCode} · ${s.className}` : undefined}
      showDate={showDate}
    />
  );

  return (
    <>
      <StudentHeader
        eyebrow={todayLongDate()}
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
          <p className="text-muted-foreground">{t.upcomingEmpty}</p>
        ) : (
          groupBy(upcoming, (s) => toLocalDate(s.startAt)).map(([day, list]) => (
            <div key={day} className={`${ui.card} flex flex-col px-5 py-2`}>
              <h3 className={`pt-2 font-bold ${day === today ? 'text-primary' : ''}`}>
                {weekdayVi(day)}, {formatLocalDate(day)}
              </h3>
              <ul className="divide-y divide-border">
                {list.map((s) => (
                  <li key={s.id}>{line(s, false)}</li>
                ))}
              </ul>
            </div>
          ))
        )}
      </section>

      {past.length ? (
        <details className={`${ui.card} px-5 py-3`}>
          <summary className="cursor-pointer font-bold">{t.past}</summary>
          <ul className="divide-y divide-border">
            {past.map((s) => (
              <li key={s.id}>{line(s, true)}</li>
            ))}
          </ul>
        </details>
      ) : null}
    </>
  );
}
