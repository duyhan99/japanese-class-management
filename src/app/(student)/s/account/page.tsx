import Link from 'next/link';

import { Avatar } from '@/components/shared/avatar';
import { StudentHeader } from '@/components/shared/student-header';
import { ui } from '@/components/ui/styles';
import { signOut } from '@/features/auth/actions';
import { CHANGE_PASSWORD_PATH } from '@/features/auth/logic';
import { MyAvatarForm, MyNameForm } from '@/features/students/components/my-profile-forms';
import { avatarSrc, formatPhone } from '@/features/students/logic';
import { getMyStudentProfile } from '@/features/students/queries';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';
import { todayLongDate } from '@/lib/time';

export default async function StudentAccountPage() {
  const [user, me] = await Promise.all([requireRole('student'), getMyStudentProfile()]);
  const name = me?.fullName ?? user.displayName;
  const src = avatarSrc(user.id, user.avatarPath);
  return (
    <>
      <StudentHeader
        eyebrow={todayLongDate()}
        title={vi.student.account.title}
        name={name}
        avatarSrc={src}
      />
      <section className={`${ui.card} flex flex-col gap-3 p-5`}>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[15px]">
          <dt className="text-muted-foreground">{vi.student.account.name}</dt>
          <dd className="font-semibold">{name}</dd>
          <dt className="text-muted-foreground">{vi.student.account.email}</dt>
          <dd className="break-all">{me?.email ?? user.email ?? '—'}</dd>
          <dt className="text-muted-foreground">{vi.student.account.phone}</dt>
          <dd>{me?.phone ? formatPhone(me.phone) : '—'}</dd>
        </dl>
      </section>
      <section className={`${ui.card} flex flex-col gap-4 p-5`}>
        <div className="flex items-center gap-4">
          <Avatar name={name} src={src} size="lg" />
          <div className="min-w-0 flex-1">
            <MyAvatarForm hasAvatar={!!user.avatarPath} />
          </div>
        </div>
      </section>
      {me ? (
        <section className={`${ui.card} p-5`}>
          <MyNameForm fullName={me.fullName} />
        </section>
      ) : null}
      <Link href={CHANGE_PASSWORD_PATH} className={`${ui.btnSecondary} no-underline`}>
        {vi.student.account.changePassword}
      </Link>
      <form action={signOut}>
        <button type="submit" className={`${ui.btnSecondary} w-full`}>
          {vi.auth.signOut}
        </button>
      </form>
      <Link href="/privacy" className="self-center text-sm">
        {vi.privacy.link}
      </Link>
    </>
  );
}
