import type { Metadata } from 'next';
import Link from 'next/link';

import { vi } from '@/lib/i18n/vi';

export const metadata: Metadata = { title: vi.privacy.title };

/** Public privacy notice (Phase 9). Static: no session, no database. */
export default function PrivacyPage() {
  const p = vi.privacy;
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-6 px-6 py-10">
      <Link href="/" className="text-sm">
        {p.back}
      </Link>
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold">{p.title}</h1>
        <p className="text-sm text-muted-foreground">{p.updated}</p>
      </div>
      {p.sections.map((sec) => (
        <section key={sec.heading} className="flex flex-col gap-2">
          <h2 className="text-lg font-bold">{sec.heading}</h2>
          {sec.body.map((para) => (
            <p key={para}>{para}</p>
          ))}
        </section>
      ))}
    </main>
  );
}
