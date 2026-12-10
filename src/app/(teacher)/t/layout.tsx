import { AccountMenu } from '@/components/shared/account-menu';
import { BrandLogo } from '@/components/shared/brand-logo';
import { TeacherNav } from '@/components/shared/teacher-nav';
import { avatarSrc } from '@/features/students/logic';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';

// AC2.2: a student (or anyone not an active teacher) is redirected away from /t/*.
// The database denies the same operations independently (RLS).
export default async function TeacherLayout({
  children,
  modal,
}: {
  children: React.ReactNode;
  /** @modal slot: an "add" page opened as a dialog over the current page. */
  modal: React.ReactNode;
}) {
  const user = await requireRole('teacher');

  const picture = avatarSrc(user.id, user.avatarPath);

  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      <div className="border-b border-border bg-card md:w-62 md:flex-none md:border-r md:border-b-0">
        <nav
          aria-label={vi.teacher.nav.label}
          className="flex flex-col gap-4 px-3.5 py-4 md:sticky md:top-0 md:max-h-dvh md:min-h-dvh md:gap-6 md:overflow-y-auto md:py-5.5"
        >
          <TeacherNav
            account={
              <AccountMenu
                name={user.displayName}
                avatarSrc={picture}
                accountHref="/t/account"
                placement="bottom-end"
                variant="avatar"
              />
            }
            brand={
              <div className="flex min-w-0 items-center gap-2.5 px-1.5">
                <BrandLogo />
                <p className="text-base leading-tight font-bold">{vi.teacher.brand}</p>
              </div>
            }
          />
          <div className="mt-auto hidden border-t border-border pt-3 md:block">
            <AccountMenu
              name={user.displayName}
              role={vi.teacher.role}
              avatarSrc={picture}
              accountHref="/t/account"
              placement="top-start"
              variant="row"
            />
          </div>
        </nav>
      </div>
      <main className="min-w-0 flex-1 px-5 pt-7 pb-10 md:px-10 md:pt-8 md:pb-14">
        <div className="page-stack mx-auto flex max-w-[1080px] flex-col gap-6">{children}</div>
      </main>
      {modal}
    </div>
  );
}
