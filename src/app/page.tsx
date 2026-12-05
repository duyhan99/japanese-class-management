import Link from 'next/link';

import { vi } from '@/lib/i18n/vi';

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold">{vi.app.name}</h1>
        <p className="text-muted-foreground">{vi.app.tagline}</p>
      </div>
      <Link
        href="/login"
        className="bg-primary text-primary-foreground inline-flex h-11 items-center justify-center rounded-md px-4 font-medium"
      >
        {vi.auth.signIn}
      </Link>
    </main>
  );
}
