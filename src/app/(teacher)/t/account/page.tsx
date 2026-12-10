import Link from 'next/link';

import { Avatar } from '@/components/shared/avatar';
import { Icon } from '@/components/shared/icon';
import { PageHeader } from '@/components/shared/page-header';
import { StickerIcon } from '@/components/shared/sticker-icon';
import { ui } from '@/components/ui/styles';
import {
  DisplayNameForm,
  TeacherAvatarForm,
} from '@/features/accounts/components/display-name-form';
import { CHANGE_PASSWORD_PATH } from '@/features/auth/logic';
import { avatarSrc } from '@/features/students/logic';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';

const a = vi.teacher.account;

export default async function TeacherAccountPage() {
  const user = await requireRole('teacher');
  return (
    <>
      <PageHeader ja={vi.ja.account} title={a.title} intro={a.intro} />
      <div className="flex flex-wrap items-start gap-4">
        <section className={`${ui.card} ${ui.cardBody} flex-[3_1_420px]`}>
          <div className="flex items-center gap-4">
            <Avatar name={user.displayName} src={avatarSrc(user.id, user.avatarPath)} size="lg" />
            <div className="flex min-w-0 flex-col">
              <p className="text-xl font-bold break-words">{user.displayName}</p>
              <p className="text-sm break-all text-muted-foreground">
                {a.email}: {user.email ?? '—'}
              </p>
            </div>
          </div>
          <TeacherAvatarForm hasAvatar={Boolean(user.avatarPath)} />
          <DisplayNameForm displayName={user.displayName} />
        </section>
        <section className={`${ui.card} flex flex-[2_1_280px] flex-col gap-2 p-3`}>
          <h2 className="px-3 pt-2 font-bold">{a.security}</h2>
          <Link href={CHANGE_PASSWORD_PATH} className={`${ui.row} text-foreground no-underline`}>
            <StickerIcon name="key" tone="cream" />
            <span className="flex-1 font-semibold">{vi.teacher.nav.changePassword}</span>
            <Icon name="chevronRight" size={18} className="text-muted-foreground" />
          </Link>
        </section>
      </div>
    </>
  );
}
