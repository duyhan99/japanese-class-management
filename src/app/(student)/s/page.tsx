import Link from 'next/link';

import { StudentHeader } from '@/components/shared/student-header';
import { Icon } from '@/components/shared/icon';
import { Mochi } from '@/components/shared/mochi';
import { callName } from '@/lib/names';
import { BannerScene } from '@/components/shared/scene';
import { StickerIcon } from '@/components/shared/sticker-icon';
import { ui } from '@/components/ui/styles';
import { getMyAssignments } from '@/features/assignments/queries';
import { getMyClasses } from '@/features/enrollments/student-queries';
import { canJoinOnline } from '@/features/schedule/logic';
import { getMySessions } from '@/features/schedule/student-queries';
import { avatarSrc } from '@/features/students/logic';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';
import { seasonOf } from '@/lib/season';
import {
  addLocalDays,
  formatDateTime,
  formatLocalDate,
  formatLongDate,
  isoWeekday,
  formatTime,
  dayPeriod,
  nowMs,
  todayLocalDate,
  toLocalDate,
  todayLongDate,
} from '@/lib/time';

export default async function StudentHomePage() {
  const today = todayLocalDate();
  const now = nowMs();
  const [user, classes, sessions, assignments] = await Promise.all([
    requireRole('student'),
    getMyClasses(),
    getMySessions(today, addLocalDays(today, 60)),
    getMyAssignments(),
  ]);
  const todo = assignments.filter((a) => a.status === 'published' && !a.submittedAt).length;
  const active = classes.filter((c) => c.status === 'active').length;
  const upcoming = sessions.filter((s) => s.status === 'scheduled' && Date.parse(s.endAt) > now);
  const next = upcoming[0];
  const later = upcoming.slice(1, 4);
  const multipleClasses = new Set(upcoming.map((s) => s.classId)).size > 1;
  const joinNow = next?.meetingUrl && canJoinOnline(next, now) ? next.meetingUrl : null;

  return (
    <>
      <StudentHeader
        eyebrow={todayLongDate()}
        ja={vi.ja.greeting[dayPeriod(now)]}
        title={vi.student.home.greeting(callName(user.displayName))}
        name={user.displayName}
        avatarSrc={avatarSrc(user.id, user.avatarPath)}
      />
      <section
        aria-labelledby="next"
        className="relative overflow-hidden rounded-hero bg-brand-soft shadow-lift"
      >
        <div className="absolute inset-x-0 bottom-0 h-24 sm:inset-y-0 sm:h-auto">
          <BannerScene season={seasonOf(today)} />
        </div>
        <Mochi
          mood={next ? 'happy' : 'sleep'}
          bob
          wave
          className="absolute right-4 bottom-2 w-16 sm:right-6 sm:w-24"
        />
        <div className="relative flex flex-col gap-2 p-5 pb-28 sm:p-6 sm:pr-36">
          <p
            id="next"
            className="self-start rounded-full bg-card px-3 py-1 text-[13px] font-bold text-brand-ink shadow-sticker"
          >
            {vi.student.home.nextSessionTitle}
          </p>
          {next ? (
            <>
              <p className="text-2xl font-bold text-foreground">
                {formatTime(next.startAt)}–{formatTime(next.endAt)}
              </p>
              <p className="font-semibold text-foreground">{formatLongDate(next.startAt)}</p>
              <p className="text-foreground">
                {next.classCode} · {next.className}
                {next.topic ? ` · ${next.topic}` : ''}
              </p>
              <p className="flex items-start gap-1.5 text-sm text-foreground">
                <Icon name="pin" size={16} className="mt-0.5 flex-none" />
                <span>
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
                </span>
              </p>
            </>
          ) : (
            <p className="text-foreground">{vi.student.home.nextSessionEmpty}</p>
          )}
          {next?.meetingUrl && !joinNow ? (
            <p className="text-sm text-foreground">{vi.student.home.joinSoon}</p>
          ) : null}
          <div className="mt-1 flex flex-wrap gap-2">
            {joinNow ? (
              <a
                href={joinNow}
                target="_blank"
                rel="noopener noreferrer"
                className={`${ui.btnPrimary} no-underline`}
              >
                <Icon name="video" size={18} />
                {vi.student.home.joinOnline}
              </a>
            ) : null}
            <Link href="/s/schedule" className={ui.btnSecondary}>
              <Icon name="calendar" size={18} />
              {vi.student.home.seeSchedule}
            </Link>
          </div>
        </div>
      </section>
      <div className="grid gap-4 md:gap-6 lg:grid-cols-[3fr_2fr] lg:items-start">
        {later.length ? (
          <section aria-labelledby="later" className={`${ui.card} ${ui.cardBody}`}>
            <h2 id="later" className={ui.cardTitle}>
              {vi.student.home.later}
            </h2>
            <ul className="flex flex-col gap-2">
              {later.map((s) => {
                const day = toLocalDate(s.startAt);
                return (
                  <li key={s.id} className={ui.row}>
                    <span
                      aria-hidden="true"
                      className="flex w-12 flex-none flex-col items-center rounded-control bg-brand-soft py-1.5 text-brand-ink"
                    >
                      <b className="text-lg leading-none">{formatLocalDate(day).slice(0, 2)}</b>
                      <span className="text-[11px]">
                        {vi.schedule.weekdaysShort[isoWeekday(day)]}
                      </span>
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="sr-only">{formatLongDate(s.startAt)}</span>
                      <b>
                        {formatTime(s.startAt)}–{formatTime(s.endAt)}
                      </b>
                      <span className="text-[13px] text-muted-foreground">
                        {[
                          multipleClasses ? `${s.classCode} · ${s.className}` : null,
                          s.locationName,
                          s.topic,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                      {s.originalStartAt ? (
                        <span className="text-[13px] text-muted-foreground">
                          {vi.schedule.rescheduledFrom(formatDateTime(s.originalStartAt))}
                        </span>
                      ) : null}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}
        <div className="flex flex-col gap-4 md:gap-6">
          {todo > 0 ? (
            <section
              className={`${ui.card} flex items-center gap-4 p-5 ${later.length ? 'lg:flex-col lg:items-start' : ''}`}
            >
              <StickerIcon name="pencil" tone="pink" tilt={2} />
              <p className="min-w-0 flex-1 font-semibold">
                {vi.student.assignments.homeTodo(todo)}
              </p>
              <Link href="/s/assignments" className={ui.btnSoft}>
                {vi.student.assignments.homeSee}
              </Link>
            </section>
          ) : null}
          <section
            className={`${ui.card} flex items-center gap-4 p-5 ${later.length ? 'lg:flex-col lg:items-start' : ''}`}
          >
            <StickerIcon name="book" tone="cream" tilt={1} />
            <p className="min-w-0 flex-1">{vi.student.home.myClasses(active)}</p>
            <Link href="/s/classes" className={ui.btnSoft}>
              {vi.student.home.seeClasses}
            </Link>
          </section>
        </div>
      </div>
    </>
  );
}
