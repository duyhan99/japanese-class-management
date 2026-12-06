import Link from 'next/link';
import { notFound } from 'next/navigation';

import { Avatar } from '@/components/shared/avatar';
import { AccountStatusBadge } from '@/components/shared/status-badge';
import { ui } from '@/components/ui/styles';
import { AccountRowActions } from '@/features/accounts/components/account-row-actions';
import { CreateLoginForm } from '@/features/students/components/create-login-form';
import { RecordStatusForm } from '@/features/students/components/record-status-form';
import { StudentForm } from '@/features/students/components/student-form';
import { avatarSrc, formatPhone } from '@/features/students/logic';
import { getStudent } from '@/features/students/queries';
import { studentIdSchema } from '@/features/students/schemas';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';

export default async function StudentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole('teacher');
  const id = studentIdSchema.safeParse((await params).id);
  if (!id.success) notFound();
  const st = await getStudent(id.data);
  if (!st) notFound();

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <Link href="/t/students" className="text-sm">
        {vi.students.back}
      </Link>
      <div className="flex items-center gap-4">
        <Avatar
          name={st.fullName}
          src={st.profileId ? avatarSrc(st.profileId, st.avatarPath) : null}
          size="lg"
        />
        <div className="flex min-w-0 flex-col gap-2">
          <h1 className="text-3xl font-bold break-words">{st.fullName}</h1>
          <div>
            <AccountStatusBadge status={st.status} />
          </div>
        </div>
      </div>

      <section className={`${ui.card} flex flex-col gap-4 p-5 md:p-6`}>
        <h2 className="text-lg font-bold">{vi.students.detailTitle}</h2>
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

      <section className={`${ui.card} flex flex-col gap-4 p-5 md:p-6`}>
        <h2 className="text-lg font-bold">{vi.students.account.heading}</h2>
        {st.profileId ? (
          <>
            <p className="break-all">{st.email}</p>
            <AccountRowActions profileId={st.profileId} status={st.status} />
          </>
        ) : st.recordActive ? (
          <CreateLoginForm studentId={st.id} email={st.email} />
        ) : (
          <p className="text-muted-foreground">{vi.students.account.none}</p>
        )}
      </section>

      {st.profileId ? null : (
        <section className={`${ui.card} flex flex-col gap-4 p-5 md:p-6`}>
          <h2 className="text-lg font-bold">{vi.students.record.heading}</h2>
          <RecordStatusForm studentId={st.id} active={st.recordActive} />
        </section>
      )}
    </div>
  );
}
