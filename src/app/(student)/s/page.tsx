import Link from 'next/link';

import { StudentHeader } from '@/components/shared/student-header';
import { Icon } from '@/components/shared/icon';
import { Mochi } from '@/components/shared/mochi';
import { callName } from '@/lib/names';
import { BannerScene } from '@/components/shared/scene';
import { StickerIcon } from '@/components/shared/sticker-icon';
import { ui } from '@/components/ui/styles';
import { getMyAssignments } from '@/features/assignments/queries';
import { ProgressBar } from '@/components/shared/progress-bar';
import { getMyClasses } from '@/features/enrollments/student-queries';
import { canJoinOnline, classProgress } from '@/features/schedule/logic';
import { getMyMaterials } from '@/features/materials/queries';
import { getMySessions } from '@/features/schedule/student-queries';
import { avatarSrc } from '@/features/students/logic';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';
import { seasonOf } from '@/lib/season';
import {
  addLocalDays,
  daysBetween,
  formatDate,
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
  // Half a year each way (the function allows 367 days): the past half feeds the
  // "sessions done" bar of each class; the upcoming list only needs the first few.
  const [user, classes, sessions, assignments, materials] = await Promise.all([
    requireRole('student'),
    getMyClasses(),
    getMySessions(addLocalDays(today, -180), addLocalDays(today, 180)),
    getMyAssignments(),
    getMyMaterials(),
  ]);
  const todo = assignments.filter((a) => a.status === 'published' && !a.submittedAt).length;
  const activeClasses = classes.filter((c) => c.status === 'active');
  const progress = classProgress(sessions, now);
  const dueSoon = assignments
    .filter((a) => a.status === 'published' && !a.submittedAt && a.dueAt)
    .map((a) => a.dueAt as string)
    .sort()[0];
  const upcoming = sessions.filter((s) => s.status === 'scheduled' && Date.parse(s.endAt) > now);
  const next = upcoming[0];
  const later = upcoming.slice(1, 5);
  const daysToNext = next ? daysBetween(today, toLocalDate(next.startAt)) : null;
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
        <div className="absolute inset-x-0 bottom-0 h-24 [-webkit-mask-image:linear-gradient(to_bottom,transparent,#000_30%)] [mask-image:linear-gradient(to_bottom,transparent,#000_30%)] lg:inset-y-0 lg:left-auto lg:h-auto lg:w-[48%] lg:[-webkit-mask-image:linear-gradient(to_right,transparent,#000_20%)] lg:[mask-image:linear-gradient(to_right,transparent,#000_20%)]">
          <BannerScene season={seasonOf(today)} />
        </div>
        <Mochi
          mood={next ? 'happy' : 'sleep'}
          bob
          wave
          className="absolute right-4 bottom-2 w-16 sm:right-6 sm:w-24"
        />
        <div className="relative flex flex-col gap-2 p-5 pb-28 sm:p-6 sm:pb-28 lg:pr-[50%] lg:pb-6">
          <div className="flex flex-wrap items-center gap-2">
            <p
              id="next"
              className="rounded-full bg-card px-3 py-1 text-[13px] font-bold text-brand-ink shadow-sticker"
            >
              {vi.student.home.nextSessionTitle}
            </p>
            {daysToNext !== null ? (
              <p className="rounded-full bg-brand px-3 py-1 text-[13px] font-bold text-brand-ink">
                {vi.student.home.countdown(daysToNext)}
              </p>
            ) : null}
          </div>
          {next ? (
            <>
              <p className="text-3xl leading-tight font-bold text-foreground">
                {formatTime(next.startAt)}–{formatTime(next.endAt)}
              </p>
              <p className="font-semibold text-foreground">{formatLongDate(next.startAt)}</p>
              <p className="flex items-start gap-1.5 text-foreground">
                <Icon name="book" size={16} className="mt-1 flex-none" />
                <span className="min-w-0">
                  {next.classCode} · {next.className}
                  {next.topic ? ` · ${next.topic}` : ''}
                </span>
              </p>
              <p className="flex items-start gap-1.5 text-sm text-foreground">
                <Icon name="pin" size={16} className="mt-0.5 flex-none" />
                <span className="min-w-0">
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
            <Link href="/s/schedule" className={ui.btnSecondary}>
              <Icon name="calendar" size={18} />
              {vi.student.home.seeSchedule}
            </Link>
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
            ) : (
              <Link href="/s/classes" className={ui.btnSecondary}>
                {vi.student.home.joinClass}
              </Link>
            )}
          </div>
        </div>
      </section>
      <div className="grid gap-4 md:gap-6 lg:grid-cols-[3fr_2fr] lg:items-start">
        <section aria-labelledby="later" className={`${ui.card} ${ui.cardBody}`}>
          <div className="flex items-center justify-between gap-3">
            <h2 id="later" className={`${ui.cardTitle} flex items-center gap-2`}>
              <Icon name="calendar" size={20} className="flex-none text-primary" />
              {vi.student.home.later}
            </h2>
            <Link href="/s/schedule" className="text-sm font-semibold">
              {vi.student.home.seeSchedule}
            </Link>
          </div>
          {later.length ? (
            <ul className="flex flex-col divide-y divide-border">
              {later.map((s) => {
                const day = toLocalDate(s.startAt);
                return (
                  <li key={s.id}>
                    <Link
                      href="/s/schedule"
                      className="flex items-center gap-3 py-3 text-foreground no-underline hover:bg-background sm:gap-4"
                    >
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
                        <span className="truncate text-[13px] text-muted-foreground">
                          {[
                            multipleClasses ? `${s.classCode} · ${s.className}` : null,
                            s.locationName,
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
                      {s.topic ? (
                        <span className="hidden max-w-[40%] flex-none truncate rounded-full bg-brand-soft px-2.5 py-0.5 text-[13px] font-semibold text-brand-ink sm:block">
                          {s.topic}
                        </span>
                      ) : null}
                      <Icon
                        name="chevronRight"
                        size={18}
                        className="flex-none text-muted-foreground"
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">{vi.student.home.laterEmpty}</p>
          )}
        </section>
        <div className="flex flex-col gap-4 md:gap-6">
          <section
            aria-labelledby="mine"
            className={`${ui.cardTip} flex flex-col gap-3 p-5 md:p-6`}
          >
            <div className="flex items-start gap-3">
              <StickerIcon name="book" tone="cream" tilt={1} />
              <div className="min-w-0">
                <h2 id="mine" className={ui.cardTitle}>
                  {vi.student.home.myClassesTitle}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {activeClasses.length === 0
                    ? vi.student.home.myClasses(0)
                    : vi.student.home.myClassesSub(activeClasses.length)}
                </p>
              </div>
            </div>
            {activeClasses.length ? (
              <ul className="grid grid-cols-2 gap-2">
                {activeClasses.slice(0, 6).map((c) => {
                  const p = progress.get(c.classId);
                  return (
                    <li
                      key={c.enrollmentId}
                      className="flex min-w-0 flex-col gap-1.5 rounded-row border border-border bg-card p-3"
                    >
                      <span className="truncate text-sm font-bold" title={`${c.code} · ${c.name}`}>
                        {c.code}
                      </span>
                      <span className="truncate text-xs text-muted-foreground">{c.name}</span>
                      {p ? (
                        <>
                          <ProgressBar value={p.done} max={p.total} />
                          <span className="text-xs text-muted-foreground tabular-nums">
                            {vi.student.home.progress(p.done, p.total)}
                          </span>
                        </>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          {vi.student.home.progressNone}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : null}
            <Link href="/s/classes" className={`${ui.btnSecondary} w-full`}>
              {vi.student.home.seeClasses}
            </Link>
          </section>
          <section aria-labelledby="works" className={`${ui.card} flex flex-col p-2`}>
            <h2 id="works" className="px-3 pt-3 pb-1 text-lg font-bold">
              {vi.student.home.worksTitle}
            </h2>
            <Link
              href="/s/assignments"
              className="flex items-center gap-3 rounded-row p-3 text-foreground no-underline hover:bg-background"
            >
              <StickerIcon name="pencil" tone="pink" tilt={2} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-semibold">{vi.student.home.worksTodo(todo)}</span>
                {dueSoon ? (
                  <span className="text-[13px] text-muted-foreground">
                    {vi.student.home.worksDue(formatDate(dueSoon))}
                  </span>
                ) : null}
              </span>
              <Icon name="chevronRight" size={18} className="flex-none text-muted-foreground" />
            </Link>
            <Link
              href="/s/materials"
              className="flex items-center gap-3 rounded-row p-3 text-foreground no-underline hover:bg-background"
            >
              <StickerIcon name="file" tone="sky" tilt={3} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-semibold">
                  {vi.student.home.worksMaterials(materials.length)}
                </span>
                {materials[0] ? (
                  <span className="truncate text-[13px] text-muted-foreground">
                    {vi.student.home.worksMaterialsNewest(materials[0].title)}
                  </span>
                ) : null}
              </span>
              <Icon name="chevronRight" size={18} className="flex-none text-muted-foreground" />
            </Link>
          </section>
        </div>
      </div>
    </>
  );
}
