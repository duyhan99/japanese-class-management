import { BrandLogoFull } from './brand-logo';
import { Mochi } from './mochi';
import { LoginScene } from './scene';
import { vi } from '@/lib/i18n/vi';

/**
 * Sign-in / change-password frame (12-Dec-2026 mockup): split screen. Left,
 * the spring illustration (torii, Fuji, sakura, a waving Mochi) with the brand
 * and the greeting; right, a calm page with the white form card and Mochi
 * peeking over its edge. On phones the illustration is a band above the form.
 * Mochi covers its eyes while a password is typed.
 */
export function AuthShell({
  ja,
  title,
  lead,
  children,
}: {
  ja: string;
  title: string;
  lead?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="mochi-watch grid min-h-dvh grid-cols-[minmax(0,1fr)] bg-background md:grid-cols-2">
      <section className="relative flex flex-col overflow-hidden bg-linear-to-b from-[var(--auth-top-from)] via-[var(--auth-top-via)] to-[var(--auth-top-to)] px-5 pt-5 pb-[170px] md:min-h-dvh md:bg-none md:px-[clamp(2rem,6vw,7rem)] md:pt-12 md:pb-0">
        {/* Phones: the scene is a short strip under the text, so the form shows without scrolling. */}
        <div className="absolute inset-x-0 bottom-0 h-[176px] [mask-image:linear-gradient(to_bottom,transparent,black_30%)] md:inset-0 md:h-auto md:[mask-image:none]">
          <LoginScene />
        </div>
        <div className="relative flex items-center gap-3 md:gap-4">
          <BrandLogoFull className="size-12 flex-none rounded-xl md:size-[76px] md:rounded-2xl" />
          <div className="flex min-w-0 flex-col gap-0.5">
            <p className="text-xl leading-tight font-bold text-brand-ink md:text-[1.875rem]">
              {vi.app.name}
            </p>
            <p className="hidden text-sm text-foreground/80 sm:block md:text-base">
              {vi.app.tagline}
            </p>
          </div>
        </div>
        <p
          lang="ja"
          aria-hidden="true"
          className="relative mt-3 font-jp text-[2.5rem] leading-[1.1] font-bold text-brand-ink md:mt-10 md:text-[clamp(3.5rem,6vw,5rem)]"
        >
          {ja}
        </p>
        <h1 className="relative mt-1 text-base font-medium text-foreground/85 md:mt-2 md:text-xl">
          {title}
        </h1>
        {lead ? (
          <div className="relative mt-1 max-w-[420px] text-sm text-foreground/80 md:mt-2 md:text-base">
            {lead}
          </div>
        ) : null}
        <div className="pointer-events-none absolute bottom-[6%] left-1/2 hidden -translate-x-[10%] md:block">
          <Mochi wave className="w-[150px]" />
        </div>
      </section>
      <main className="relative z-10 -mt-14 flex items-start justify-center px-4 pb-8 md:mt-0 md:items-center md:px-10 md:py-16">
        <div className="relative w-full max-w-[440px]">
          <div className="absolute -top-[62px] right-6 md:-top-[78px] md:right-8">
            <Mochi bob paws className="w-[88px] md:w-[112px]" />
          </div>
          <div className="relative flex flex-col gap-4 rounded-[24px] border border-border bg-card px-5 pt-6 pb-6 shadow-form md:px-8 md:pt-9 md:pb-7">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
