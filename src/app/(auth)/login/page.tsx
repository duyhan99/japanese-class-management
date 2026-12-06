import Link from 'next/link';
import { redirect } from 'next/navigation';

import { AuthShell } from '@/components/shared/auth-shell';
import { CHANGE_PASSWORD_PATH, homePathForRole } from '@/features/auth/logic';
import { LoginForm } from '@/features/auth/components/login-form';
import { getCurrentUser, hasSessionWithoutActiveProfile } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const user = await getCurrentUser();
  if (user) redirect(user.mustChangePassword ? CHANGE_PASSWORD_PATH : homePathForRole(user.role));
  const inactive = await hasSessionWithoutActiveProfile();

  const { next } = await searchParams;
  return (
    <AuthShell ja={vi.app.welcomeJa} title={vi.app.name} lead={<p>{vi.app.tagline}</p>}>
      <h2 className="text-[1.375rem] font-bold">{vi.auth.signIn}</h2>
      <LoginForm
        next={typeof next === 'string' ? next : undefined}
        notice={inactive ? vi.auth.accountInactive : undefined}
      />
      <Link href="/privacy" className="inline-flex min-h-11 items-center self-center text-sm">
        {vi.privacy.link}
      </Link>
    </AuthShell>
  );
}
