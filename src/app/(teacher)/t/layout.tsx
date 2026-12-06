import Link from 'next/link';

import { TeacherNav } from '@/components/shared/teacher-nav';
import { signOut } from '@/features/auth/actions';
import { CHANGE_PASSWORD_PATH } from '@/features/auth/logic';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';

// AC2.2: a student (or anyone not an active teacher) is redirected away from /t/*.
// The database denies the same operations independently (RLS).
export default async function TeacherLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole('teacher');

  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      <nav
        aria-label={vi.teacher.nav.label}
        className="flex flex-col gap-3 border-b border-border bg-card px-4 py-4 md:w-60 md:flex-none md:border-r md:border-b-0 md:py-6"
      >
        <div className="flex items-center gap-2.5 px-2 md:pb-4">
          <div
            aria-hidden="true"
            className="font-jp flex size-9 items-center justify-center rounded-lg bg-brand font-medium text-brand-ink"
          >
            日
          </div>
          <p className="text-[15px] leading-tight font-bold">{vi.teacher.brand}</p>
        </div>
        <TeacherNav />
        <div className="mt-auto hidden flex-col gap-1 px-2 pt-6 text-sm md:flex">
          <p className="truncate font-semibold">{user.displayName}</p>
          <Link href={CHANGE_PASSWORD_PATH} className="text-primary underline">
            {vi.teacher.nav.changePassword}
          </Link>
          <form action={signOut}>
            <button type="submit" className="text-primary underline">
              {vi.auth.signOut}
            </button>
          </form>
        </div>
      </nav>
      <main className="min-w-0 flex-1 px-5 py-7 md:px-10 md:py-8">{children}</main>
      <div className="flex gap-5 px-5 pb-6 text-sm md:hidden">
        <Link href={CHANGE_PASSWORD_PATH} className="text-primary underline">
          {vi.teacher.nav.changePassword}
        </Link>
        <form action={signOut}>
          <button type="submit" className="text-primary underline">
            {vi.auth.signOut}
          </button>
        </form>
      </div>
    </div>
  );
}
