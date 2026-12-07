import Link from 'next/link';

import { Avatar } from '@/components/shared/avatar';
import { Icon } from '@/components/shared/icon';
import { StickerIcon } from '@/components/shared/sticker-icon';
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
        ja={vi.ja.account}
        title={vi.student.account.title}
        name={name}
        avatarSrc={src}
      />
      <div className="grid gap-4 md:grid-cols-2 md:items-start md:gap-6">
        <section className={`${ui.card} flex flex-col gap-4 p-5`}>
          <div className="flex items-center gap-4">
            <Avatar name={name} src={src} size="xl" />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <p className="text-xl font-bold break-words">{name}</p>
              <MyAvatarForm hasAvatar={!!user.avatarPath} />
            </div>
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-row bg-background p-4 text-[15px]">
            <dt className="text-muted-foreground">{vi.student.account.email}</dt>
            <dd className="break-all">{me?.email ?? user.email ?? '—'}</dd>
            <dt className="text-muted-foreground">{vi.student.account.phone}</dt>
            <dd>{me?.phone ? formatPhone(me.phone) : '—'}</dd>
          </dl>
        </section>
        {me ? (
          <section className={`${ui.card} p-5`}>
            <MyNameForm fullName={me.fullName} />
          </section>
        ) : null}
        <section className={`${ui.card} flex flex-col gap-2 p-3`}>
          <Link href={CHANGE_PASSWORD_PATH} className={`${ui.row} text-foreground no-underline`}>
            <StickerIcon name="key" tone="cream" />
            <span className="flex-1 font-semibold">{vi.student.account.changePassword}</span>
            <Icon name="chevronRight" size={18} className="text-muted-foreground" />
          </Link>
          <form action={signOut}>
            <button type="submit" className={`${ui.row} w-full text-left text-danger`}>
              <StickerIcon name="logout" tone="danger" />
              <span className="flex-1 font-semibold">{vi.auth.signOut}</span>
            </button>
          </form>
        </section>
      </div>
      <Link href="/privacy" className="inline-flex min-h-11 items-center self-center text-sm">
        {vi.privacy.link}
      </Link>
    </>
  );
}
