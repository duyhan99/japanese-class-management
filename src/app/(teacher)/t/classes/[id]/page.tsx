import Link from 'next/link';
import { notFound } from 'next/navigation';

import { ui } from '@/components/ui/styles';
import { ClassFees, type FeeRowView } from '@/features/classes/components/class-fees';
import { ClassForm } from '@/features/classes/components/class-form';
import { ClassStatusBadge } from '@/features/classes/components/class-status-badge';
import { ClassStatusForm } from '@/features/classes/components/class-status-form';
import { ClassSchedule } from '@/features/schedule/components/class-schedule';
import { getClassSchedule } from '@/features/schedule/queries';
import { ClassRoster } from '@/features/enrollments/components/class-roster';
import { enrollableStudents, getClassRoster } from '@/features/enrollments/queries';
import { feeTimeline, isReadOnly } from '@/features/classes/logic';
import { getClass, locationOptions } from '@/features/classes/queries';
import { classIdSchema } from '@/features/classes/schemas';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';
import { formatVnd } from '@/lib/money';
import { formatLocalDate, nowMs, todayLocalDate } from '@/lib/time';

const c = vi.classes;

export default async function ClassDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const id = classIdSchema.safeParse((await params).id);
  if (!id.success) notFound();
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

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <Link href="/t/classes" className="text-sm">
        {c.back}
      </Link>
      <div className="flex flex-col gap-2">
        <p className="font-mono text-sm text-muted-foreground">{klass.code}</p>
        <h1 className="text-3xl font-bold break-words">{klass.name}</h1>
        <div>
          <ClassStatusBadge status={klass.status} />
        </div>
      </div>

      <section className={`${ui.card} flex flex-col gap-4 p-5 md:p-6`}>
        <h2 className="text-lg font-bold">{c.lifecycle.heading}</h2>
        <ClassStatusForm classId={klass.id} status={klass.status} />
      </section>

      <section className={`${ui.card} flex flex-col gap-4 p-5 md:p-6`}>
        <h2 className="text-lg font-bold">{vi.enrollments.roster.heading}</h2>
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

      <section className={`${ui.card} flex flex-col gap-4 p-5 md:p-6`}>
        <h2 className="text-lg font-bold">{vi.schedule.heading}</h2>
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

      <section className={`${ui.card} flex flex-col gap-4 p-5 md:p-6`}>
        <h2 className="text-lg font-bold">{c.fees.heading}</h2>
        <ClassFees
          key={klass.status}
          classId={klass.id}
          rows={feeRows}
          today={today}
          readOnly={isReadOnly(klass.status)}
        />
      </section>

      <section className={`${ui.card} flex flex-col gap-4 p-5 md:p-6`}>
        <h2 className="text-lg font-bold">{c.form.heading}</h2>
        <ClassForm
          key={klass.status}
          klass={klass}
          locations={locationChoices}
          readOnly={isReadOnly(klass.status)}
        />
      </section>
    </div>
  );
}
