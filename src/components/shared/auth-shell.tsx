import { BrandLogoFull } from './brand-logo';
import { Mochi } from './mochi';
import { LandscapeScene } from './scene';

/**
 * Sign-in / change-password frame (design.md 4.2): full landscape, greeting
 * on the left, a floating white form card on the right with Mochi on its edge.
 * Stacks on phones. Mochi covers its eyes while a password is typed.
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
    <div className="mochi-watch relative min-h-dvh overflow-hidden bg-[#BFE4EF]">
      <LandscapeScene />
      <main className="relative mx-auto flex min-h-dvh max-w-[1200px] flex-wrap items-center justify-between gap-x-12 gap-y-6 px-5 py-8 md:px-10 md:py-14">
        <div className="flex flex-[1_1_420px] flex-col gap-3 self-start md:gap-4 md:pt-2">
          <div className="flex items-center gap-4 md:gap-6">
            <BrandLogoFull className="size-24 flex-none md:size-32" />
            <p
              lang="ja"
              aria-hidden="true"
              className="font-jp text-[2.75rem] leading-[1.1] font-medium text-brand-ink md:text-[4rem]"
            >
              {ja}
            </p>
          </div>
          <h1 className="text-[1.75rem] leading-tight font-bold md:text-[2.125rem]">{title}</h1>
          {lead ? <div className="max-w-[420px] text-base md:text-lg">{lead}</div> : null}
        </div>
        <div className="relative mt-16 w-full max-w-[440px] flex-[0_1_440px]">
          <div className="absolute -top-[86px] right-9">
            <Mochi bob paws className="w-[124px]" />
          </div>
          <div className="flex flex-col gap-4 rounded-[28px] bg-card px-6 pt-8 pb-7 shadow-form md:px-8 md:pt-9">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
