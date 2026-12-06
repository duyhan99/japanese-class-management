import Link from 'next/link';
import { redirect } from 'next/navigation';

import { AuthShell } from '@/components/shared/auth-shell';
import { ChangePasswordForm } from '@/features/auth/components/change-password-form';
import { LOGIN_PATH, homePathForRole } from '@/features/auth/logic';
import { getCurrentUser } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';

// OD-14: forced after a temporary password; also reachable from "Tôi" to change voluntarily.
export default async function ChangePasswordPage() {
  const user = await getCurrentUser();
  if (!user) redirect(LOGIN_PATH);

  return (
    <AuthShell
      ja={user.mustChangePassword ? vi.ja.firstTime : vi.app.welcomeJa}
      title={
        user.mustChangePassword
          ? vi.changePassword.greeting(user.displayName)
          : vi.changePassword.title
      }
      lead={user.mustChangePassword ? <p>{vi.changePassword.intro}</p> : null}
    >
      {user.mustChangePassword ? (
        <h2 className="text-[1.375rem] font-bold">{vi.changePassword.title}</h2>
      ) : null}
      <ChangePasswordForm />
      {user.mustChangePassword ? null : (
        <Link
          href={homePathForRole(user.role)}
          className="inline-flex min-h-11 items-center self-center text-sm font-semibold"
        >
          {vi.common.back}
        </Link>
      )}
      <p className="text-center text-[13px] text-muted-foreground">
        {vi.changePassword.footnote}
      </p>
    </AuthShell>
  );
}
