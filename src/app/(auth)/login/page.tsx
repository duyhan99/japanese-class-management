import Link from 'next/link';
import { redirect } from 'next/navigation';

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
    <main className="mx-auto flex min-h-dvh max-w-md flex-col">
      <div className="flex min-h-60 flex-col justify-end gap-1.5 rounded-b-[2rem] bg-brand px-7 pt-10 pb-8">
        <p lang="ja" className="font-jp text-4xl leading-none font-medium text-primary">
          {vi.app.welcomeJa}
        </p>
        <h1 className="text-[1.75rem] leading-tight font-bold text-foreground">{vi.app.name}</h1>
        <p className="text-[15px] text-foreground">{vi.app.tagline}</p>
      </div>
      <div className="flex flex-col gap-4 px-7 py-7">
        <h2 className="text-xl font-bold">{vi.auth.signIn}</h2>
        <LoginForm
          next={typeof next === 'string' ? next : undefined}
          notice={inactive ? vi.auth.accountInactive : undefined}
        />
        <Link href="/privacy" className="self-center text-sm">
          {vi.privacy.link}
        </Link>
      </div>
    </main>
  );
}
