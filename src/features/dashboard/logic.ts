/**
 * What the teacher's greeting banner says (11-Dec-2026). Pure: the page passes
 * the facts, the banner renders the words from vi.ts. The banner never lists
 * times or class names (the "Hôm nay" card below does); it only summarises the
 * day, names the single most important thing waiting, and offers one action.
 */

export type DayState =
  | { kind: 'night' } // 22:00–04:00 and nothing is on: rest
  | { kind: 'live' } // a lesson is in progress now
  | { kind: 'upcoming'; count: number } // lessons still to teach today
  | { kind: 'done'; count: number } // all of today's lessons are over
  | { kind: 'weekend' } // Saturday/Sunday without lessons
  | { kind: 'free' }; // a weekday without lessons

export type Attention =
  { kind: 'requests'; count: number } | { kind: 'tuition'; count: number } | { kind: 'none' };

export type BannerAction = 'requests' | 'tuition' | 'schedule' | 'assignment';

export type BannerInput = {
  /** Hour 0–23 in the business time zone. */
  hour: number;
  /** ISO weekday, Monday = 1 … Sunday = 7. */
  weekday: number;
  /** Today's lessons that are not cancelled. */
  sessions: readonly { startMs: number; endMs: number }[];
  nowMs: number;
  pendingRequests: number;
  owedTuition: number;
};

export type BannerState = {
  day: DayState;
  attention: Attention;
  action: BannerAction;
  /** Mochi: happy while something waits, relaxed when all is calm, asleep at night. */
  mood: 'happy' | 'relax' | 'sleep';
};

export function isNight(hour: number): boolean {
  return hour >= 22 || hour < 4;
}

export function bannerState(i: BannerInput): BannerState {
  const live = i.sessions.some((s) => s.startMs <= i.nowMs && i.nowMs < s.endMs);
  const remaining = i.sessions.filter((s) => s.endMs > i.nowMs).length;

  let day: DayState;
  if (live) day = { kind: 'live' };
  else if (remaining > 0) day = { kind: 'upcoming', count: remaining };
  else if (i.sessions.length > 0) day = { kind: 'done', count: i.sessions.length };
  else if (isNight(i.hour)) day = { kind: 'night' };
  else if (i.weekday >= 6) day = { kind: 'weekend' };
  else day = { kind: 'free' };

  const attention: Attention =
    i.pendingRequests > 0
      ? { kind: 'requests', count: i.pendingRequests }
      : i.owedTuition > 0
        ? { kind: 'tuition', count: i.owedTuition }
        : { kind: 'none' };

  const action: BannerAction =
    attention.kind === 'requests'
      ? 'requests'
      : attention.kind === 'tuition'
        ? 'tuition'
        : day.kind === 'live' || day.kind === 'upcoming'
          ? 'schedule'
          : 'assignment';

  const mood = isNight(i.hour) ? 'sleep' : attention.kind === 'none' ? 'relax' : 'happy';
  return { day, attention, action, mood };
}
