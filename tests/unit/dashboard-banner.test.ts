import { describe, expect, it } from 'vitest';

import { bannerState, isNight } from '@/features/dashboard/logic';

const H = 3_600_000;
const base = {
  hour: 9,
  weekday: 2,
  sessions: [],
  nowMs: 10 * H,
  pendingRequests: 0,
  owedTuition: 0,
};

describe('bannerState', () => {
  it('a calm weekday suggests writing an assignment and relaxes Mochi', () => {
    const s = bannerState(base);
    expect(s.day).toEqual({ kind: 'free' });
    expect(s.attention).toEqual({ kind: 'none' });
    expect(s.action).toBe('assignment');
    expect(s.mood).toBe('relax');
  });

  it('pending requests come first, then unpaid tuition', () => {
    expect(bannerState({ ...base, pendingRequests: 3, owedTuition: 2 }).attention).toEqual({
      kind: 'requests',
      count: 3,
    });
    const t = bannerState({ ...base, owedTuition: 2 });
    expect(t.attention).toEqual({ kind: 'tuition', count: 2 });
    expect(t.action).toBe('tuition');
    expect(t.mood).toBe('happy');
  });

  it('counts only the lessons still to teach, and notices a lesson in progress', () => {
    const sessions = [
      { startMs: 8 * H, endMs: 9 * H },
      { startMs: 10 * H, endMs: 11 * H },
      { startMs: 18 * H, endMs: 19 * H },
    ];
    const live = bannerState({ ...base, sessions, nowMs: 10.5 * H });
    expect(live.day).toEqual({ kind: 'live' });
    expect(live.action).toBe('schedule');
    const upcoming = bannerState({ ...base, sessions, nowMs: 9.5 * H });
    expect(upcoming.day).toEqual({ kind: 'upcoming', count: 2 });
    const done = bannerState({ ...base, sessions, nowMs: 20 * H });
    expect(done.day).toEqual({ kind: 'done', count: 3 });
    expect(done.action).toBe('assignment');
  });

  it('the weekend and the night have their own tone', () => {
    expect(bannerState({ ...base, weekday: 6 }).day).toEqual({ kind: 'weekend' });
    const night = bannerState({ ...base, hour: 23 });
    expect(night.day).toEqual({ kind: 'night' });
    expect(night.mood).toBe('sleep');
    expect(isNight(3)).toBe(true);
    expect(isNight(4)).toBe(false);
    expect(isNight(22)).toBe(true);
  });
});
