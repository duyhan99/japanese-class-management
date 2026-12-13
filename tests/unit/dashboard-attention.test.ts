import { describe, expect, it } from 'vitest';

import {
  attentionStudents,
  type AttentionAssignment,
  type AttentionEnrollment,
  type AttentionSubmission,
} from '@/features/dashboard/logic';

const DAY = 86_400_000;
const NOW = Date.parse('2026-12-11T05:00:00Z');
const iso = (offsetDays: number) => new Date(NOW + offsetDays * DAY).toISOString();
const date = (offsetDays: number) => iso(offsetDays).slice(0, 10);

const enr = (studentId: string, startDate = '2026-01-01', classId = 'c1'): AttentionEnrollment => ({
  studentId,
  classId,
  startDate,
});
const asg = (id: string, dueOffset: number | null, o: Partial<AttentionAssignment> = {}) =>
  ({
    id,
    classId: 'c1',
    status: 'published',
    dueAt: dueOffset === null ? null : iso(dueOffset),
    closedAt: null,
    maxScore: 10,
    dueDate: dueOffset === null ? null : date(dueOffset),
    ...o,
  }) satisfies AttentionAssignment;
const sub = (assignmentId: string, studentId: string, score: number | null, gradedOffset = -1) =>
  ({
    assignmentId,
    studentId,
    score,
    gradedAt: score === null ? null : iso(gradedOffset),
  }) satisfies AttentionSubmission;

const run = (
  enrollments: AttentionEnrollment[],
  assignments: AttentionAssignment[],
  submissions: AttentionSubmission[] = [],
) => attentionStudents({ nowMs: NOW, enrollments, assignments, submissions });

describe('attentionStudents: missed work', () => {
  it('flags a student who has not submitted an overdue assignment', () => {
    expect(run([enr('s1')], [asg('a1', -2)])).toEqual([{ studentId: 's1', missed: 1, low: false }]);
  });

  it('a late submission clears it (late work is allowed)', () => {
    expect(run([enr('s1')], [asg('a1', -2)], [sub('a1', 's1', null)])).toEqual([]);
  });

  it('ignores drafts, not-yet-due, no due date and old assignments', () => {
    const list = [asg('d', -2, { status: 'draft' }), asg('f', 2), asg('n', null), asg('old', -40)];
    expect(run([enr('s1')], list)).toEqual([]);
  });

  it('ignores an assignment closed before its due date, counts one closed after', () => {
    const early = asg('e', -2, { status: 'closed', closedAt: iso(-5) });
    const late = asg('l', -2, { status: 'closed', closedAt: iso(-1) });
    expect(run([enr('s1')], [early])).toEqual([]);
    expect(run([enr('s1')], [late])).toHaveLength(1);
  });

  it('does not blame a student who joined after the deadline', () => {
    expect(run([enr('s1', date(-1))], [asg('a1', -2)])).toEqual([]);
  });

  it('only counts the student’s own classes', () => {
    expect(run([enr('s1', '2026-01-01', 'other')], [asg('a1', -2)])).toEqual([]);
  });

  it('orders by most missed first', () => {
    const r = run([enr('s1'), enr('s2')], [asg('a1', -2), asg('a2', -3)], [sub('a1', 's1', null)]);
    expect(r.map((x) => [x.studentId, x.missed])).toEqual([
      ['s2', 2],
      ['s1', 1],
    ]);
  });
});

describe('attentionStudents: low scores', () => {
  const two = [asg('a1', -10), asg('a2', -5)];

  it('flags two low scores in a row', () => {
    const subs = [sub('a1', 's1', 4, -9), sub('a2', 's1', 3, -4)];
    expect(run([enr('s1')], two, subs)).toEqual([{ studentId: 's1', missed: 0, low: true }]);
  });

  it('a recent good score clears it', () => {
    const subs = [sub('a1', 's1', 4, -9), sub('a2', 's1', 8, -4)];
    expect(run([enr('s1')], two, subs)).toEqual([]);
  });

  it('needs two graded scores; ignores feedback-only work', () => {
    const lows = (r: ReturnType<typeof run>) => r.filter((x) => x.low);
    expect(lows(run([enr('s1')], two, [sub('a1', 's1', null), sub('a2', 's1', 3, -4)]))).toEqual(
      [],
    );
    const fb = [asg('a1', -10, { maxScore: null }), asg('a2', -5)];
    expect(lows(run([enr('s1')], fb, [sub('a1', 's1', 0, -9), sub('a2', 's1', 3, -4)]))).toEqual(
      [],
    );
  });

  it('a student no longer enrolled is not listed', () => {
    const subs = [
      sub('a1', 'gone', 1, -9),
      sub('a2', 'gone', 1, -4),
      sub('a1', 's1', null),
      sub('a2', 's1', null),
    ];
    expect(run([enr('s1')], two, subs)).toEqual([]);
  });
});
