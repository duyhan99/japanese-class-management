import { notFound } from 'next/navigation';

import { Icon } from '@/components/shared/icon';
import { NavContent, NavTransition } from '@/components/shared/nav-transition';
import { BackLink } from '@/components/shared/page-header';
import { TabNav } from '@/components/shared/tab-nav';
import { classToneBg, ui } from '@/components/ui/styles';
import { ClassStepper } from '@/features/classes/components/class-stepper';
import { ClassFees, type FeeRowView } from '@/features/classes/components/class-fees';
import { ClassForm } from '@/features/classes/components/class-form';
import { ClassStatusBadge } from '@/features/classes/components/class-status-badge';
import { ClassStatusForm } from '@/features/classes/components/class-status-form';
import { ClassSchedule } from '@/features/schedule/components/class-schedule';
import { getClassSchedule } from '@/features/schedule/queries';
import { ClassRoster } from '@/features/enrollments/components/class-roster';
import { enrollableStudents, getClassRoster } from '@/features/enrollments/queries';
import { classTone, feeTimeline, isReadOnly } from '@/features/classes/logic';
import { getClass, locationOptions } from '@/features/classes/queries';
import { classIdSchema } from '@/features/classes/schemas';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';
import { parseTab } from '@/lib/tabs';
import { formatVnd } from '@/lib/money';
import { formatLocalDate, nowMs, todayLocalDate } from '@/lib/time';

const c = vi.classes;
const tabs = vi.teacher.tabs.class;
const TABS = ['students', 'schedule', 'info'] as const;

export default async function ClassDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const [{ id: rawId }, sp] = await Promise.all([params, searchParams]);
  const id = classIdSchema.safeParse(rawId);
  if (!id.success) notFound();
  const tab = parseTab(sp.tab, TABS, 'students');
  // One parallel round with the auth check (OD-35: every round trip counts; RLS guards the reads).
  const [, klass, locations, roster, schedule, students] = await Promise.all([
    requireRole('teacher'),
    getClass(id.data),
    locationOptions(),
    getClassRoster(id.data),
    getClassSchedule(id.data),
    enrollableStudents(),
  ]);
  if (!klass) notFound();
  const inClass = new Set(roster.active.map((r) => r.studentId));
  const options = students.filter((s) => !inClass.has(s.id));
  // Keep the class's current location in the list even if it was deactivated.
  const locationChoices =
    klass.locationId && !locations.some((l) => l.id === klass.locationId)
      ? [
          ...locations,
          {
            id: klass.locationId,
            name: klass.locationName ?? '—',
            isActive: klass.locationActive ?? false,
          },
        ]
      : locations;

  const today = todayLocalDate();
  const now = nowMs();
  const timeline = feeTimeline(klass.fees, today);
  const view =
    (kind: FeeRowView['kind']) =>
    (f: (typeof klass.fees)[number]): FeeRowView => ({
      id: f.id,
      amount: formatVnd(f.monthlyFee),
      from: formatLocalDate(f.effectiveFrom),
      note: f.note,
      kind,
    });
  const feeRows: FeeRowView[] = [
    ...timeline.upcoming.map(view('upcoming')),
    ...(timeline.current ? [view('current')(timeline.current)] : []),
    ...timeline.past.map(view('past')),
  ];

  const seatCount = roster.active.length;
  const base = `/t/classes/${klass.id}`;
  const tabItems = TABS.map((key) => ({
    key,
    label: tabs[key],
    href: key === 'students' ? base : `${base}?tab=${key}`,
  }));

  return (
    <>
      <BackLink href="/t/classes" label={c.back} />
      <section className={`${ui.card} overflow-hidden`}>
        <div className={`relative h-20 ${classToneBg[classTone(klass.code)]}`}>
          <span className="absolute -bottom-4 left-6 -rotate-2 rounded-[10px] bg-card px-3.5 py-1.5 text-[15px] font-bold shadow-[0_2px_8px_rgb(0_0_0/0.12)]">
            {klass.code}
          </span>
        </div>
        <div className="flex flex-col gap-3 px-5 pt-8 pb-5 md:px-6 md:pb-6">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[1.75rem] leading-tight font-bold break-words">{klass.name}</h1>
            <ClassStatusBadge status={klass.status} />
          </div>
          <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-muted-foreground">
            <li className="inline-flex items-center gap-2">
              <Icon name="calendar" size={16} />
              {klass.startDate
                ? `${formatLocalDate(klass.startDate)}${klass.endDate ? ` – ${formatLocalDate(klass.endDate)}` : ''}`
                : c.noDates}
            </li>
            <li className="inline-flex items-center gap-2">
              <Icon name="pin" size={16} />
              {klass.locationName ?? c.noLocation}
            </li>
            <li className="inline-flex items-center gap-2">
              <Icon name="wallet" size={16} />
              {klass.currentFee === null
                ? c.fees.none
                : c.fees.perMonth(formatVnd(klass.currentFee))}
            </li>
            <li className="inline-flex items-center gap-2">
              <Icon name="users" size={16} />
              {c.seats}: {c.seatsValue(seatCount, klass.capacity)}
            </li>
          </ul>
          <ClassStepper status={klass.status} />
        </div>
      </section>

      <NavTransition>
        <TabNav label={tabs.label} current={tab} tabs={tabItems} />
        <NavContent viewKey={tab} className="flex flex-col gap-4">
          {tab === 'students' ? (
            <section className={`${ui.card} ${ui.cardBody}`}>
              <h2 className={ui.cardTitle}>{vi.enrollments.roster.heading}</h2>
              <ClassRoster
                classId={klass.id}
                classStatus={klass.status}
                capacity={klass.capacity}
                active={roster.active}
                history={roster.history}
                pending={roster.pending}
                options={options}
              />
            </section>
          ) : null}

          {tab === 'schedule' ? (
            <section className={`${ui.card} ${ui.cardBody}`}>
              <h2 className={ui.cardTitle}>{vi.schedule.heading}</h2>
              <ClassSchedule
                classId={klass.id}
                classStatus={klass.status}
                startDate={klass.startDate}
                endDate={klass.endDate}
                today={today}
                now={now}
                slots={schedule.slots}
                sessions={schedule.sessions}
                locations={locations.filter((l) => l.isActive)}
              />
            </section>
          ) : null}

          {tab === 'info' ? (
            <div className="flex flex-wrap items-start gap-4">
              <div className="flex min-w-0 flex-[3_1_520px] flex-col gap-4">
                <section className={`${ui.card} ${ui.cardBody}`}>
                  <h2 className={ui.cardTitle}>{c.form.heading}</h2>
                  <ClassForm
                    key={klass.status}
                    klass={klass}
                    locations={locationChoices}
                    readOnly={isReadOnly(klass.status)}
                  />
                </section>
              </div>
              <div className="flex min-w-0 flex-[2_1_320px] flex-col gap-4">
                <section className={`${ui.card} ${ui.cardBody}`}>
                  <h2 className={ui.cardTitle}>{c.lifecycle.heading}</h2>
                  <ClassStatusForm classId={klass.id} status={klass.status} />
                </section>
                <section className={`${ui.card} ${ui.cardBody}`}>
                  <h2 className={ui.cardTitle}>{c.fees.heading}</h2>
                  <ClassFees
                    key={klass.status}
                    classId={klass.id}
                    rows={feeRows}
                    today={today}
                    readOnly={isReadOnly(klass.status)}
                  />
                </section>
              </div>
            </div>
          ) : null}
        </NavContent>
      </NavTransition>
    </>
  );
}
