import Link from 'next/link';

import { ui } from '@/components/ui/styles';

import { Icon } from './icon';

/**
 * Standard page header (design.md 4.1): Japanese eyebrow → H1 → one-sentence
 * intro; actions on the right, bottoms aligned. The Japanese word is
 * decoration, so it is hidden from screen readers.
 */
export function PageHeader({
  ja,
  eyebrow,
  title,
  intro,
  back,
  actions,
}: {
  ja?: string;
  /** Small line above the title, e.g. today's date. */
  eyebrow?: React.ReactNode;
  title: string;
  intro?: React.ReactNode;
  back?: { href: string; label: string };
  actions?: React.ReactNode;
}) {
  return (
    <header className="flex flex-col gap-3">
      {back ? <BackLink href={back.href} label={back.label} /> : null}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex max-w-2xl min-w-0 flex-col gap-1">
          {eyebrow || ja ? (
            <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
              {ja ? (
                <span lang="ja" aria-hidden="true" className={ui.eyebrowJa}>
                  {ja}
                </span>
              ) : null}
              {eyebrow}
            </p>
          ) : null}
          <h1 className="text-[1.75rem] leading-tight font-bold tracking-[-0.01em] md:text-[2rem]">
            {title}
          </h1>
          {intro ? <p className="text-[15px] text-muted-foreground">{intro}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2.5">{actions}</div> : null}
      </div>
    </header>
  );
}

/** "← list" link above a detail page. */
export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 items-center gap-1.5 self-start text-sm font-semibold no-underline"
    >
      <Icon name="arrowLeft" size={18} />
      {label}
    </Link>
  );
}
