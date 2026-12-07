'use client';

import Link from 'next/link';

import { Mochi } from '@/components/shared/mochi';
import { ui } from '@/components/ui/styles';
import { vi } from '@/lib/i18n/vi';

// Vietnamese replacement for Next's default "This page couldn't load" screen
// when a server component throws. The digest matches the server log entry.
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-7 py-8">
      <Mochi mood="sleep" className="w-24 self-start" />
      <h1 className="text-2xl font-bold">{vi.errorPage.title}</h1>
      <p className="text-muted-foreground">{vi.errorPage.body}</p>
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={reset} className={ui.btnPrimary}>
          {vi.errorPage.retry}
        </button>
        <Link href="/" className={ui.btnSecondary}>
          {vi.errorPage.home}
        </Link>
      </div>
      {error.digest ? (
        <p className="font-mono text-xs text-muted-foreground">{vi.errorPage.code(error.digest)}</p>
      ) : null}
    </main>
  );
}
