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

// ---------------------------------------------------------------------------
// "Cần chú ý" (12-Dec-2026): students worth a look, from data the app already
// has. No attendance (OD-37). Two signals, both about assignments (OD-11):
//   - missed: a due date has passed and the student has not submitted
//     (late submissions are allowed, so a submission clears it);
//   - low: the last two graded scores are both under half the maximum.
// ---------------------------------------------------------------------------

/** Only assignments due within this many days count as "missed". */
export const ATTENTION_WINDOW_DAYS = 30;
/** A score under this share of the maximum is "low". */
export const LOW_SCORE_RATIO = 0.5;
/** How many cards the dashboard shows. */
export const ATTENTION_LIMIT = 5;

export type AttentionEnrollment = {
  studentId: string;
  classId: string;
  /** yyyy-MM-dd, first day in the class. */
  startDate: string;
};

export type AttentionAssignment = {
  id: string;
  classId: string;
  status: 'draft' | 'published' | 'closed';
  /** ISO instant, or null (no due date: never "missed"). */
  dueAt: string | null;
  /** ISO instant the assignment was closed, if it was. */
  closedAt: string | null;
  /** Null = feedback only (no score). */
  maxScore: number | null;
  /** yyyy-MM-dd of dueAt in the business time zone. */
  dueDate: string | null;
};

export type AttentionSubmission = {
  assignmentId: string;
  studentId: string;
  score: number | null;
  gradedAt: string | null;
};

export type AttentionStudent = {
  studentId: string;
  missed: number;
  low: boolean;
};

/**
 * Students needing attention, worst first (most missed, then low scores),
 * all of them; the page shows the first ATTENTION_LIMIT.
 */
export function attentionStudents(input: {
  nowMs: number;
  enrollments: readonly AttentionEnrollment[];
  assignments: readonly AttentionAssignment[];
  submissions: readonly AttentionSubmission[];
}): AttentionStudent[] {
  const windowStart = input.nowMs - ATTENTION_WINDOW_DAYS * 86_400_000;
  const submitted = new Set(input.submissions.map((s) => `${s.assignmentId}|${s.studentId}`));
  const byClass = new Map<string, AttentionAssignment[]>();
  for (const a of input.assignments) {
    const list = byClass.get(a.classId) ?? [];
    list.push(a);
    byClass.set(a.classId, list);
  }
  const maxOf = new Map(input.assignments.map((a) => [a.id, a.maxScore] as const));

  const missed = new Map<string, number>();
  for (const e of input.enrollments) {
    for (const a of byClass.get(e.classId) ?? []) {
      if (a.status === 'draft' || !a.dueAt || !a.dueDate) continue;
      const due = Date.parse(a.dueAt);
      if (due >= input.nowMs || due < windowStart) continue;
      // A class closed the assignment before it was due: nobody missed it.
      if (a.status === 'closed' && (!a.closedAt || Date.parse(a.closedAt) < due)) continue;
      // Joined after the deadline: not their miss.
      if (e.startDate > a.dueDate) continue;
      if (submitted.has(`${a.id}|${e.studentId}`)) continue;
      missed.set(e.studentId, (missed.get(e.studentId) ?? 0) + 1);
    }
  }

  const graded = new Map<string, { at: number; ratio: number }[]>();
  for (const s of input.submissions) {
    const max = maxOf.get(s.assignmentId);
    if (s.score === null || !s.gradedAt || !max || max <= 0) continue;
    const list = graded.get(s.studentId) ?? [];
    list.push({ at: Date.parse(s.gradedAt), ratio: s.score / max });
    graded.set(s.studentId, list);
  }
  const lowStudents = new Set<string>();
  for (const [studentId, list] of graded) {
    const latest = list.sort((x, y) => y.at - x.at).slice(0, 2);
    if (latest.length === 2 && latest.every((g) => g.ratio < LOW_SCORE_RATIO))
      lowStudents.add(studentId);
  }

  const active = new Set(input.enrollments.map((e) => e.studentId));
  const ids = new Set([...missed.keys(), ...lowStudents]);
  return [...ids]
    .filter((id) => active.has(id))
    .map((studentId) => ({
      studentId,
      missed: missed.get(studentId) ?? 0,
      low: lowStudents.has(studentId),
    }))
    .sort((a, b) => b.missed - a.missed || Number(b.low) - Number(a.low));
}
