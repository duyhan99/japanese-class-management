import { LoginForm } from '@/features/auth/components/login-form';
import { vi } from '@/lib/i18n/vi';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { next } = await searchParams;
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 p-6">
      <h1 className="text-2xl font-semibold">{vi.auth.signIn}</h1>
      <LoginForm next={typeof next === 'string' ? next : undefined} />
    </main>
  );
}
