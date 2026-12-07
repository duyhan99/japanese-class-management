import Link from 'next/link';

import { Avatar } from '@/components/shared/avatar';
import { BrandLogo } from '@/components/shared/brand-logo';
import { Icon } from '@/components/shared/icon';
import { TeacherNav } from '@/components/shared/teacher-nav';
import { avatarSrc } from '@/features/students/logic';
import { signOut } from '@/features/auth/actions';
import { CHANGE_PASSWORD_PATH } from '@/features/auth/logic';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';

const accountButton =
  'flex min-h-11 flex-1 items-center justify-center rounded-[10px] bg-card px-2 text-[13px] font-semibold no-underline hover:bg-brand-soft';

// AC2.2: a student (or anyone not an active teacher) is redirected away from /t/*.
// The database denies the same operations independently (RLS).
export default async function TeacherLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole('teacher');

  const account = (
    <div className="flex flex-col gap-2 rounded-2xl bg-background p-3">
      <Link
        href="/t/account"
        aria-label={`${user.displayName} · ${vi.teacher.account.open}`}
        className="flex min-h-11 items-center gap-2.5 rounded-[10px] p-1 text-foreground no-underline hover:bg-card"
      >
        <Avatar name={user.displayName} src={avatarSrc(user.id, user.avatarPath)} size="sm" />
        <span className="flex min-w-0 flex-1 flex-col leading-tight">
          <span className="truncate text-sm font-bold">{user.displayName}</span>
          <span className="text-xs text-muted-foreground">{vi.teacher.role}</span>
        </span>
        <Icon name="chevronRight" size={16} className="text-muted-foreground" />
      </Link>
      <div className="flex gap-1.5">
        <Link href={CHANGE_PASSWORD_PATH} className={`${accountButton} text-foreground`}>
          {vi.teacher.nav.changePassword}
        </Link>
        <form action={signOut} className="flex flex-1">
          <button type="submit" className={`${accountButton} text-danger`}>
            {vi.auth.signOut}
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      <div className="border-b border-border bg-card md:w-62 md:flex-none md:border-r md:border-b-0">
        <nav
          aria-label={vi.teacher.nav.label}
          className="flex flex-col gap-4 px-3.5 py-4 md:sticky md:top-0 md:max-h-dvh md:min-h-dvh md:gap-6 md:overflow-y-auto md:py-5.5"
        >
          <TeacherNav
            brand={
              <div className="flex min-w-0 items-center gap-2.5 px-1.5">
                <BrandLogo />
                <p className="text-base leading-tight font-bold">{vi.teacher.brand}</p>
              </div>
            }
          />
          <div className="mt-auto hidden md:block">{account}</div>
        </nav>
      </div>
      <main className="min-w-0 flex-1 px-5 pt-7 pb-10 md:px-10 md:pt-8 md:pb-14">
        <div className="page-stack mx-auto flex max-w-[1080px] flex-col gap-6">{children}</div>
      </main>
      <div className="px-5 pb-6 md:hidden">{account}</div>
    </div>
  );
}
