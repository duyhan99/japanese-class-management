import Link from 'next/link';

import { StudentHeader } from '@/components/shared/student-header';
import { ui } from '@/components/ui/styles';
import { getMyClasses } from '@/features/enrollments/student-queries';
import { SessionLine } from '@/features/schedule/components/session-line';
import { sessionState } from '@/features/schedule/logic';
import { getMySessions } from '@/features/schedule/student-queries';
import { avatarSrc } from '@/features/students/logic';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';
import {
  addLocalDays,
  formatLongDate,
  formatTime,
  nowMs,
  todayLocalDate,
  todayLongDate,
} from '@/lib/time';

export default async function StudentHomePage() {
  const today = todayLocalDate();
  const now = nowMs();
  const [user, classes, sessions] = await Promise.all([
    requireRole('student'),
    getMyClasses(),
    getMySessions(today, addLocalDays(today, 60)),
  ]);
  const active = classes.filter((c) => c.status === 'active').length;
  const upcoming = sessions.filter((s) => s.status === 'scheduled' && Date.parse(s.endAt) > now);
  const next = upcoming[0];
  const later = upcoming.slice(1, 4);
  const multipleClasses = new Set(upcoming.map((s) => s.classId)).size > 1;
  const firstName = user.displayName.trim().split(/\s+/).pop() ?? user.displayName;

  return (
    <>
      <StudentHeader
        eyebrow={todayLongDate()}
        title={vi.student.home.greeting(firstName)}
        name={user.displayName}
        avatarSrc={avatarSrc(user.id, user.avatarPath)}
      />
      <section className="flex flex-col gap-2 rounded-[1.25rem] bg-brand p-5">
        <p className="text-[13px] font-semibold tracking-wide text-brand-ink uppercase">
          {vi.student.home.nextSessionTitle}
        </p>
        {next ? (
          <>
            <p className="text-xl font-bold text-foreground">
              {formatLongDate(next.startAt)} · {formatTime(next.startAt)}–{formatTime(next.endAt)}
            </p>
            <p className="text-foreground">
              {next.classCode} · {next.className}
              {next.topic ? ` · ${next.topic}` : ''}
            </p>
            <p className="text-brand-ink">
              {next.locationAddress
                ? `${next.locationName} – ${next.locationAddress}`
                : next.locationName}
              {next.locationMapUrl ? (
                <>
                  {' · '}
                  <a href={next.locationMapUrl} target="_blank" rel="noopener noreferrer">
                    {vi.student.schedule.map}
                  </a>
                </>
              ) : null}
            </p>
          </>
        ) : (
          <p className="text-foreground">{vi.student.home.nextSessionEmpty}</p>
        )}
        <Link href="/s/schedule" className={`${ui.btnSecondary} self-start no-underline`}>
          {vi.student.home.seeSchedule}
        </Link>
      </section>
      {later.length ? (
        <section aria-labelledby="later" className={`${ui.card} flex flex-col gap-1 p-5`}>
          <h2 id="later" className="text-lg font-bold">
            {vi.student.home.later}
          </h2>
          <ul className="divide-y divide-border">
            {later.map((s) => (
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
                  classLabel={multipleClasses ? `${s.classCode} · ${s.className}` : undefined}
                  showDate
                />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <section className={`${ui.card} flex flex-col gap-3 p-5`}>
        <p>{vi.student.home.myClasses(active)}</p>
        <Link href="/s/classes" className={`${ui.btnSoft} self-start no-underline`}>
          {vi.student.home.seeClasses}
        </Link>
      </section>
    </>
  );
}
