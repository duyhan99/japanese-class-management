import Link from 'next/link';
import { redirect } from 'next/navigation';

import { ChangePasswordForm } from '@/features/auth/components/change-password-form';
import { LOGIN_PATH, homePathForRole } from '@/features/auth/logic';
import { getCurrentUser } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';

// OD-14: forced after a temporary password; also reachable from "Tôi" to change voluntarily.
export default async function ChangePasswordPage() {
  const user = await getCurrentUser();
  if (!user) redirect(LOGIN_PATH);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-5 px-7 py-8">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-brand text-primary">
        <svg
          width="28"
          height="28"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="4" y="10" width="16" height="11" rx="2.5" />
          <path d="M8 10V7a4 4 0 0 1 8 0v3" />
        </svg>
      </div>
      <div className="flex flex-col gap-2">
        <h1 className="text-[1.625rem] leading-snug font-bold">
          {user.mustChangePassword
            ? vi.changePassword.greeting(user.displayName)
            : vi.changePassword.title}
        </h1>
        {user.mustChangePassword ? (
          <p className="text-[15px] text-muted-foreground">{vi.changePassword.intro}</p>
        ) : null}
      </div>
      <ChangePasswordForm />
      {user.mustChangePassword ? null : (
        <Link href={homePathForRole(user.role)} className="text-sm text-primary underline">
          {vi.common.back}
        </Link>
      )}
      <p className="text-[13px] text-muted-foreground">{vi.changePassword.footnote}</p>
    </main>
  );
}
