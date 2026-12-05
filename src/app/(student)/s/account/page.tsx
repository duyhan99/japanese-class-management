import Link from 'next/link';

import { StudentHeader } from '@/components/shared/student-header';
import { ui } from '@/components/ui/styles';
import { signOut } from '@/features/auth/actions';
import { CHANGE_PASSWORD_PATH } from '@/features/auth/logic';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';
import { todayLongDate } from '@/lib/time';

export default async function StudentAccountPage() {
  const user = await requireRole('student');
  return (
    <>
      <StudentHeader
        eyebrow={todayLongDate()}
        title={vi.student.account.title}
        name={user.displayName}
      />
      <section className={`${ui.card} flex flex-col gap-3 p-5`}>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[15px]">
          <dt className="text-muted-foreground">{vi.student.account.name}</dt>
          <dd className="font-semibold">{user.displayName}</dd>
          <dt className="text-muted-foreground">{vi.student.account.email}</dt>
          <dd className="break-all">{user.email ?? '—'}</dd>
        </dl>
      </section>
      <Link href={CHANGE_PASSWORD_PATH} className={`${ui.btnSecondary} no-underline`}>
        {vi.student.account.changePassword}
      </Link>
      <form action={signOut}>
        <button type="submit" className={`${ui.btnSecondary} w-full`}>
          {vi.auth.signOut}
        </button>
      </form>
    </>
  );
}
