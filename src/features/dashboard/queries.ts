import 'server-only';

import { z } from 'zod';

import { checkParse } from '@/lib/server/observe';
import { createClient } from '@/lib/supabase/server';
import { toLocalDate } from '@/lib/time';

import type { AttentionAssignment, AttentionEnrollment, AttentionSubmission } from './logic';

const enrollmentRow = z.object({
  student_id: z.uuid(),
  class_id: z.uuid(),
  start_date: z.string(),
  student: z.object({
    full_name: z.string(),
    profile_id: z.uuid().nullable(),
    profile: z.object({ avatar_path: z.string().nullable() }).nullable(),
  }),
});

const assignmentRow = z.object({
  id: z.uuid(),
  class_id: z.uuid(),
  status: z.enum(['draft', 'published', 'closed']),
  due_at: z.string().nullable(),
  closed_at: z.string().nullable(),
  max_score: z.coerce.number().nullable(),
});

const submissionRow = z.object({
  assignment_id: z.uuid(),
  student_id: z.uuid(),
  score: z.coerce.number().nullable(),
  graded_at: z.string().nullable(),
});

export type AttentionData = {
  enrollments: AttentionEnrollment[];
  assignments: AttentionAssignment[];
  submissions: AttentionSubmission[];
  students: Map<string, { name: string; profileId: string | null; avatarPath: string | null }>;
};

const EMPTY: AttentionData = {
  enrollments: [],
  assignments: [],
  submissions: [],
  students: new Map(),
};

/**
 * Teacher: the raw facts behind the "Cần chú ý" card (three reads, run next
 * to the rest of the dashboard's reads). RLS limits them to the Teacher.
 */
export async function getAttentionData(): Promise<AttentionData> {
  const supabase = await createClient();
  const [enr, asg, sub] = await Promise.all([
    supabase
      .from('enrollments')
      .select(
        'student_id, class_id, start_date, student:students!inner(full_name, profile_id, profile:profiles!students_profile_id_fkey(avatar_path))',
      )
      .eq('status', 'active'),
    supabase
      .from('assignments')
      .select('id, class_id, status, due_at, closed_at, max_score')
      .neq('status', 'draft')
      .not('due_at', 'is', null),
    supabase.from('submissions').select('assignment_id, student_id, score, graded_at'),
  ]);
  const enrollments = checkParse('attention:enrollments', z.array(enrollmentRow), enr.data ?? []);
  const assignments = checkParse('attention:assignments', z.array(assignmentRow), asg.data ?? []);
  const submissions = checkParse('attention:submissions', z.array(submissionRow), sub.data ?? []);
  if (!enrollments.success || !assignments.success || !submissions.success) return EMPTY;

  return {
    enrollments: enrollments.data.map((e) => ({
      studentId: e.student_id,
      classId: e.class_id,
      startDate: e.start_date,
    })),
    assignments: assignments.data.map((a) => ({
      id: a.id,
      classId: a.class_id,
      status: a.status,
      dueAt: a.due_at,
      closedAt: a.closed_at,
      maxScore: a.max_score,
      dueDate: a.due_at ? toLocalDate(a.due_at) : null,
    })),
    submissions: submissions.data.map((s) => ({
      assignmentId: s.assignment_id,
      studentId: s.student_id,
      score: s.score,
      gradedAt: s.graded_at,
    })),
    students: new Map(
      enrollments.data.map((e) => [
        e.student_id,
        {
          name: e.student.full_name,
          profileId: e.student.profile_id,
          avatarPath: e.student.profile?.avatar_path ?? null,
        },
      ]),
    ),
  };
}
