import Link from 'next/link';

import { Icon } from '@/components/shared/icon';
import { Mochi } from '@/components/shared/mochi';
import { BannerScene } from '@/components/shared/scene';
import { ui } from '@/components/ui/styles';
import { vi } from '@/lib/i18n/vi';
import type { Season } from '@/lib/season';

import type { BannerAction, BannerState } from '../logic';

const b = vi.teacher.dashboard.banner;

const ACTIONS: Record<BannerAction, { href: string; label: string }> = {
  requests: { href: '/t/requests', label: b.action.requests },
  tuition: { href: '/t/tuition', label: b.action.tuition },
  schedule: { href: '/t/schedule', label: b.action.schedule },
  assignment: { href: '/t/assignments/new', label: b.action.assignment },
};

function dayText(d: BannerState['day']): string {
  switch (d.kind) {
    case 'upcoming':
      return b.day.upcoming(d.count);
    case 'done':
      return b.day.done(d.count);
    default:
      return b.day[d.kind];
  }
}

function attentionText(a: BannerState['attention']): string {
  return a.kind === 'none' ? b.attention.none : b.attention[a.kind](a.count);
}

/**
 * The teacher's greeting banner: a frosted panel over the season's scene. It
 * welcomes, summarises the day in two short sentences and offers the one action
 * that matters now. It never lists lessons (the "Hôm nay" card does).
 */
export function GreetingBanner({
  ja,
  name,
  season,
  state,
}: {
  ja: string;
  name: string;
  season: Season;
  state: BannerState;
}) {
  const action = ACTIONS[state.action];
  return (
    <section className="relative overflow-hidden rounded-hero bg-brand shadow-lift">
      <BannerScene season={season} />
      <div className="absolute right-4 bottom-2 md:right-24 md:bottom-3">
        <Mochi mood={state.mood} wave={state.mood === 'happy'} className="w-16 md:w-24" />
      </div>
      <div className="relative flex items-center p-3 pb-20 md:p-4">
        <div className="flex w-full max-w-[620px] flex-col gap-1 rounded-card border border-[var(--glass-border)] bg-[var(--glass)] px-4 py-3.5 shadow-float sm:px-5 sm:py-4 backdrop-blur-md">
          <span lang="ja" aria-hidden="true" className={ui.eyebrowJa}>
            {ja}
          </span>
          <h2 className="text-2xl leading-tight font-bold">{vi.teacher.dashboard.hello(name)}</h2>
          <p className="text-[15px] text-foreground/80">
            {dayText(state.day)} {attentionText(state.attention)}
          </p>
          <div className="mt-1.5">
            <Link href={action.href} className={`${ui.btnPrimary} gap-1.5`}>
              {action.label}
              <Icon name="chevronRight" size={18} />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
