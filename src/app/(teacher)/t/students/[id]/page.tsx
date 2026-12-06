import Link from 'next/link';
import { notFound } from 'next/navigation';

import { Avatar } from '@/components/shared/avatar';
import { Icon } from '@/components/shared/icon';
import { BackLink } from '@/components/shared/page-header';
import { AccountStatusBadge } from '@/components/shared/status-badge';
import { classToneBg, ui } from '@/components/ui/styles';
import { classTone } from '@/features/classes/logic';
import { EnrollmentStatusBadge } from '@/features/enrollments/components/enrollment-status-badge';
import { studentClasses } from '@/features/enrollments/queries';
import { AccountRowActions } from '@/features/accounts/components/account-row-actions';
import { CreateLoginForm } from '@/features/students/components/create-login-form';
import { EraseForm } from '@/features/students/components/erase-form';
import { RecordStatusForm } from '@/features/students/components/record-status-form';
import { StudentForm } from '@/features/students/components/student-form';
import { avatarSrc, formatPhone } from '@/features/students/logic';
import { getStudent } from '@/features/students/queries';
import { studentIdSchema } from '@/features/students/schemas';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';
import { formatDateTime, formatLocalDate } from '@/lib/time';

export default async function StudentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const id = studentIdSchema.safeParse((await params).id);
  if (!id.success) notFound();
  const [, st, classes] = await Promise.all([
    requireRole('teacher'),
    getStudent(id.data),
    studentClasses(id.data),
  ]);
  if (!st) notFound();
  const sc = vi.enrollments.studentClasses;

  const contact = [st.email, st.phone ? formatPhone(st.phone) : null].filter(Boolean).join(' · ');

  return (
    <>
      <BackLink href="/t/students" label={vi.students.back} />
      <section className={`${ui.card} flex flex-wrap items-center gap-5 p-5 md:p-6`}>
        <Avatar
          name={st.fullName}
          src={st.profileId ? avatarSrc(st.profileId, st.avatarPath) : null}
          size="lg"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <h1 className="text-[1.75rem] leading-tight font-bold break-words">{st.fullName}</h1>
          {contact ? (
            <p className="text-sm break-all text-muted-foreground">{contact}</p>
          ) : null}
          <div>
            <AccountStatusBadge status={st.status} />
          </div>
        </div>
      </section>

      {st.erasedAt ? (
        <p role="status" className="rounded-control bg-neutral-bg px-3.5 py-3 text-neutral">
          {vi.students.erase.erasedNote(formatDateTime(st.erasedAt))}
        </p>
      ) : null}

      <div className="flex flex-wrap items-start gap-4">
        {st.erasedAt ? null : (
          <section className={`${ui.card} ${ui.cardBody} flex-[3_1_460px]`}>
            <h2 className={ui.cardTitle}>{vi.students.infoTitle}</h2>
            <StudentForm
              mode="edit"
              defaults={{
                studentId: st.id,
                fullName: st.fullName,
                email: st.email,
                phone: st.phone ? formatPhone(st.phone) : null,
                dateOfBirth: st.dateOfBirth,
                notes: st.notes,
                emailLocked: st.profileId !== null,
              }}
            />
          </section>
        )}

        <div className="flex flex-[2_1_300px] flex-col gap-4">
          <section className={`${ui.card} ${ui.cardBody}`}>
            <h2 className={ui.cardTitle}>{sc.heading}</h2>
            {classes.length === 0 ? (
              <p className="text-sm text-muted-foreground">{sc.empty}</p>
            ) : (
              <ul className="flex flex-col divide-y divide-border">
                {classes.map((e) => (
                  <li key={e.id} className="flex flex-wrap items-center gap-3 py-2.5">
                    <span
                      aria-hidden="true"
                      className={`h-10 w-1.5 flex-none rounded ${classToneBg[classTone(e.classCode)]}`}
                    />
                    <span className="min-w-0 flex-1">
                      <Link
                        href={`/t/classes/${e.classId}`}
                        className="block font-semibold text-foreground no-underline hover:underline"
                      >
                        {e.className}
                      </Link>
                      <span className="block text-[13px] text-muted-foreground">
                        {e.classCode} ·{' '}
                        {e.endDate
                          ? vi.enrollments.roster.period(
                              formatLocalDate(e.startDate),
                              formatLocalDate(e.endDate),
                            )
                          : vi.enrollments.roster.since(formatLocalDate(e.startDate))}
                      </span>
                    </span>
                    <EnrollmentStatusBadge status={e.status} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          {st.erasedAt ? null : (
            <section className={`${ui.card} ${ui.cardBody}`}>
              <h2 className={ui.cardTitle}>{vi.students.account.heading}</h2>
              {st.profileId ? (
                <>
                  <p className="text-sm break-all">{st.email}</p>
                  <AccountRowActions profileId={st.profileId} status={st.status} />
                </>
              ) : st.recordActive ? (
                <CreateLoginForm studentId={st.id} email={st.email} />
              ) : (
                <p className="text-sm text-muted-foreground">{vi.students.account.none}</p>
              )}
            </section>
          )}

          {st.profileId || st.erasedAt ? null : (
            <section className={`${ui.card} ${ui.cardBody}`}>
              <h2 className={ui.cardTitle}>{vi.students.record.heading}</h2>
              <RecordStatusForm studentId={st.id} active={st.recordActive} />
            </section>
          )}

          {st.erasedAt ? null : (
            <details className={`${ui.cardDanger} group`}>
              <summary className={`${ui.summary} text-danger`}>
                {vi.students.erase.heading}
                <Icon name="chevronRight" size={18} className="transition group-open:rotate-90" />
              </summary>
              <div className="flex flex-col gap-3.5 px-5 pb-5 md:px-6 md:pb-6">
                <EraseForm studentId={st.id} stopped={!st.recordActive} />
              </div>
            </details>
          )}
        </div>
      </div>
    </>
  );
}
