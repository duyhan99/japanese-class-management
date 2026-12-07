import { Badge } from '@/components/shared/badge';
import { EmptyState } from '@/components/shared/empty-state';
import { Icon } from '@/components/shared/icon';
import { StudentHeader } from '@/components/shared/student-header';
import { ui } from '@/components/ui/styles';
import { EnrollmentStatusBadge } from '@/features/enrollments/components/enrollment-status-badge';
import { RequestClassForm } from '@/features/enrollments/components/request-class-form';
import { StudentClassCard } from '@/features/enrollments/components/student-class-card';
import { myRequestView } from '@/features/enrollments/logic';
import { getCatalog, getMyClasses } from '@/features/enrollments/student-queries';
import { avatarSrc } from '@/features/students/logic';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';
import { formatLocalDate, todayLongDate } from '@/lib/time';

const t = vi.student.classes;

/** Student "Lớp học" tab: own classes, the catalogue (OD-21), past classes (OD-08). */
export default async function StudentClassesPage() {
  const [user, mine, catalog] = await Promise.all([
    requireRole('student'),
    getMyClasses(),
    getCatalog(),
  ]);
  const active = mine.filter((c) => c.status === 'active');
  const history = mine.filter((c) => c.status !== 'active');
  const open = catalog.filter((c) => !c.isEnrolled);

  return (
    <>
      <StudentHeader
        eyebrow={todayLongDate()}
        ja={vi.ja.classes}
        title={t.title}
        name={user.displayName}
        avatarSrc={avatarSrc(user.id, user.avatarPath)}
      />

      <section aria-labelledby="my-classes" className="flex flex-col gap-3">
        <h2 id="my-classes" className="text-lg font-bold">
          {t.mine}
        </h2>
        {active.length === 0 ? (
          <section className={ui.card}>
            <EmptyState compact text={t.mineEmpty} />
          </section>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 md:items-start">
            {active.map((c) => (
              <StudentClassCard
                key={c.enrollmentId}
                code={c.code}
                name={c.name}
                level={c.level}
                startDate={c.startDate}
                endDate={c.endDate}
                locationName={c.locationName}
                locationAddress={c.locationAddress}
                locationMapUrl={c.locationMapUrl}
                badges={<EnrollmentStatusBadge status={c.status} />}
              >
                <p className="text-sm text-muted-foreground">{t.since(formatLocalDate(c.from))}</p>
              </StudentClassCard>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="catalog" className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="catalog" className="text-lg font-bold">
            {t.catalog}
          </h2>
          <p className="text-sm text-muted-foreground">{t.catalogIntro}</p>
        </div>
        {open.length === 0 ? (
          <section className={ui.card}>
            <EmptyState compact text={t.catalogEmpty} />
          </section>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 md:items-start">
            {open.map((c) => (
              <StudentClassCard
                key={c.id}
                code={c.code}
                name={c.name}
                level={c.level}
                description={c.description}
                startDate={c.startDate}
                endDate={c.endDate}
                locationName={c.locationName}
                locationAddress={c.locationAddress}
                locationMapUrl={c.locationMapUrl}
                badges={
                  <>
                    <Badge
                      tone={c.status === 'open' ? 'brand' : 'neutral'}
                      mark={c.status === 'open' ? '●' : '▶'}
                      label={t.status[c.status === 'open' ? 'open' : 'in_progress']}
                    />
                    {c.hasSeats ? (
                      <Badge tone="success" mark="✓" label={t.seats} />
                    ) : (
                      <Badge tone="warning" mark="!" label={t.noSeats} />
                    )}
                  </>
                }
              >
                {c.hasSeats ? null : (
                  <p className="text-sm text-muted-foreground">{t.noSeatsHint}</p>
                )}
                <RequestClassForm classId={c.id} view={myRequestView(c)} />
              </StudentClassCard>
            ))}
          </div>
        )}
      </section>

      {history.length ? (
        <details className="group flex flex-col gap-3">
          <summary className={`${ui.summary} px-0 md:px-0`}>
            {t.history(history.length)}
            <Icon name="chevronRight" size={18} className="transition group-open:rotate-90" />
          </summary>
          <div className="mt-1 grid gap-3 md:grid-cols-2 md:items-start">
            {history.map((c) => (
              <StudentClassCard
                key={c.enrollmentId}
                code={c.code}
                name={c.name}
                level={c.level}
                startDate={c.startDate}
                endDate={c.endDate}
                locationName={c.locationName}
                locationAddress={c.locationAddress}
                locationMapUrl={c.locationMapUrl}
                badges={<EnrollmentStatusBadge status={c.status} />}
              >
                <p className="text-sm text-muted-foreground">
                  {t.period(formatLocalDate(c.from), c.until ? formatLocalDate(c.until) : '—')}
                </p>
              </StudentClassCard>
            ))}
          </div>
        </details>
      ) : null}
    </>
  );
}
