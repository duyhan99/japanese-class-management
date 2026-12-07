import type { Metadata } from 'next';

import { BrandLogo } from '@/components/shared/brand-logo';
import { BackLink } from '@/components/shared/page-header';
import { ui } from '@/components/ui/styles';
import { vi } from '@/lib/i18n/vi';

export const metadata: Metadata = { title: vi.privacy.title };

/** Public privacy notice (Phase 9). Static: no session, no database. */
export default function PrivacyPage() {
  const p = vi.privacy;
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-5 px-5 py-8 md:py-12">
      <BackLink href="/" label={p.back} />
      <article className={`${ui.card} flex flex-col gap-6 p-5 md:p-8`}>
        <header className="flex items-center gap-4">
          <BrandLogo className="size-14" />
          <div className="flex flex-col gap-1">
            <h1 className="text-[1.75rem] leading-tight font-bold">{p.title}</h1>
            <p className="text-sm text-muted-foreground">{p.updated}</p>
          </div>
        </header>
        {p.sections.map((sec) => (
          <section key={sec.heading} className="flex flex-col gap-2">
            <h2 className="text-lg font-bold">{sec.heading}</h2>
            {sec.body.map((para) => (
              <p key={para} className="leading-relaxed">
                {para}
              </p>
            ))}
          </section>
        ))}
      </article>
    </main>
  );
}
