import 'server-only';

import { z } from 'zod';

import { checkParse } from '@/lib/server/observe';
import { createClient } from '@/lib/supabase/server';

import { ASSIGNMENT_STATUSES, type AssignmentStatus } from './logic';

const classRef = z.object({ id: z.uuid(), code: z.string(), name: z.string() });
const num = z.union([z.number(), z.string()]).transform((v) => Number(v));

const row = z.object({
  id: z.uuid(),
  title: z.string(),
  instructions: z.string().nullable(),
  due_at: z.string().nullable(),
  max_score: num.nullable(),
  status: z.enum(ASSIGNMENT_STATUSES),
  published_at: z.string().nullable(),
  results_released_at: z.string().nullable(),
  created_at: z.string(),
  source: z.string().nullable(),
  tags: z.array(z.string()),
  class: classRef,
});

export type AssignmentItem = {
  id: string;
  title: string;
  instructions: string | null;
  dueAt: string | null;
  maxScore: number | null;
  status: AssignmentStatus;
  publishedAt: string | null;
  /** "Chấm xong" pressed: students see their results (OD-11, AC8.4). */
  resultsReleasedAt: string | null;
  createdAt: string;
  /** Textbook or source, typed by the Teacher. */
  source: string | null;
  /** Free-text labels typed by the Teacher. */
  tags: string[];
  class: { id: string; code: string; name: string };
};

const COLUMNS =
  'id, title, instructions, due_at, max_score, status, published_at, results_released_at, created_at, source, tags, class:classes(id, code, name)';

const toItem = (r: z.infer<typeof row>): AssignmentItem => ({
  id: r.id,
  title: r.title,
  instructions: r.instructions,
  dueAt: r.due_at,
  maxScore: r.max_score,
  status: r.status,
  publishedAt: r.published_at,
  resultsReleasedAt: r.results_released_at,
  createdAt: r.created_at,
  source: r.source,
  tags: r.tags,
  class: r.class,
});

export type AssignmentListItem = AssignmentItem & {
  submitted: number;
  graded: number;
  enrolled: number;
};

/** Teacher: every assignment (newest first) with submitted / enrolled counts. */
export async function listAssignments(): Promise<AssignmentListItem[]> {
  const supabase = await createClient();
  const [list, subs, enr] = await Promise.all([
    supabase.from('assignments').select(COLUMNS).order('created_at', { ascending: false }),
    supabase.from('submissions').select('assignment_id, graded_at'),
    supabase.from('enrollments').select('class_id').eq('status', 'active'),
  ]);
  const rows = checkParse('listAssignments', z.array(row), list.data ?? []);
  if (!rows.success) return [];
  const submitted = new Map<string, number>();
  const graded = new Map<string, number>();
  for (const s of (subs.data ?? []) as { assignment_id: string; graded_at: string | null }[]) {
    submitted.set(s.assignment_id, (submitted.get(s.assignment_id) ?? 0) + 1);
    if (s.graded_at) graded.set(s.assignment_id, (graded.get(s.assignment_id) ?? 0) + 1);
  }
  const enrolled = new Map<string, number>();
  for (const e of (enr.data ?? []) as { class_id: string }[])
    enrolled.set(e.class_id, (enrolled.get(e.class_id) ?? 0) + 1);
  return rows.data.map((r) => ({
    ...toItem(r),
    submitted: submitted.get(r.id) ?? 0,
    graded: graded.get(r.id) ?? 0,
    enrolled: enrolled.get(r.class.id) ?? 0,
  }));
}

const fileRow = z.object({ id: z.uuid(), file_name: z.string(), size_bytes: z.number().int() });

const attachmentRow = z.object({
  id: z.uuid(),
  kind: z.enum(['file', 'link']),
  file_name: z.string().nullable(),
  size_bytes: z.number().int().nullable(),
  url: z.string().nullable(),
});

/** Exercise file (download through /api/assignments/attachments/[id]) or link. */
export type Attachment = {
  id: string;
  kind: 'file' | 'link';
  fileName: string | null;
  sizeBytes: number | null;
  url: string | null;
};

const toAttachment = (a: z.infer<typeof attachmentRow>): Attachment => ({
  id: a.id,
  kind: a.kind,
  fileName: a.file_name,
  sizeBytes: a.size_bytes,
  url: a.url,
});

const submissionRow = z.object({
  id: z.uuid(),
  student_id: z.uuid(),
  note: z.string().nullable(),
  submitted_at: z.string(),
  is_late: z.boolean(),
  submit_count: z.number().int(),
  score: num.nullable(),
  feedback: z.string().nullable(),
  graded_at: z.string().nullable(),
  files: z.array(fileRow),
  student: z.object({ full_name: z.string() }).nullable(),
});

const detailRow = row.extend({
  attachments: z.array(attachmentRow.extend({ created_at: z.string() })),
  roster: z
    .object({
      enrollments: z.array(
        z.object({
          student_id: z.uuid(),
          status: z.string(),
          student: z.object({ full_name: z.string() }).nullable(),
        }),
      ),
    })
    .nullable(),
});

export type SubmissionFile = { id: string; fileName: string; sizeBytes: number };

export type RosterRow = {
  studentId: string;
  name: string;
  enrolled: boolean;
  submission: {
    id: string;
    note: string | null;
    submittedAt: string;
    isLate: boolean;
    submitCount: number;
    score: number | null;
    feedback: string | null;
    gradedAt: string | null;
    files: SubmissionFile[];
  } | null;
};

export type AssignmentDetail = AssignmentItem & { roster: RosterRow[]; attachments: Attachment[] };

/**
 * Teacher: one assignment with every active student of its class and their
 * submission. Students who submitted and later left the class are listed too.
 */
export async function getAssignment(id: string): Promise<AssignmentDetail | null> {
  const supabase = await createClient();
  // One round trip each, in parallel (OD-35): the class roster is embedded.
  const [a, subs] = await Promise.all([
    supabase
      .from('assignments')
      .select(
        `${COLUMNS}, attachments:assignment_attachments(id, kind, file_name, size_bytes, url, created_at), roster:classes(enrollments(student_id, status, student:students(full_name)))`,
      )
      .eq('id', id)
      .eq('roster.enrollments.status', 'active')
      .maybeSingle(),
    supabase
      .from('submissions')
      .select(
        'id, student_id, note, submitted_at, is_late, submit_count, score, feedback, graded_at, files:submission_files(id, file_name, size_bytes), student:students(full_name)',
      )
      .eq('assignment_id', id),
  ]);
  const r = checkParse('getAssignment', detailRow, a.data);
  if (!r.success) return null;
  const submissions = checkParse(
    'getAssignment.submissions',
    z.array(submissionRow),
    subs.data ?? [],
  );
  const byStudent = new Map(
    (submissions.success ? submissions.data : []).map((s) => [s.student_id, s]),
  );
  const roster: RosterRow[] = [];
  const seen = new Set<string>();
  const add = (studentId: string, name: string, isEnrolled: boolean) => {
    if (seen.has(studentId)) return;
    seen.add(studentId);
    const s = byStudent.get(studentId);
    roster.push({
      studentId,
      name,
      enrolled: isEnrolled,
      submission: s
        ? {
            id: s.id,
            note: s.note,
            submittedAt: s.submitted_at,
            isLate: s.is_late,
            submitCount: s.submit_count,
            score: s.score,
            feedback: s.feedback,
            gradedAt: s.graded_at,
            files: s.files.map((f) => ({
              id: f.id,
              fileName: f.file_name,
              sizeBytes: f.size_bytes,
            })),
          }
        : null,
    });
  };
  for (const e of r.data.roster?.enrollments ?? [])
    if (e.status === 'active') add(e.student_id, e.student?.full_name ?? '', true);
  for (const s of byStudent.values()) add(s.student_id, s.student?.full_name ?? '', false);
  roster.sort((x, y) => x.name.localeCompare(y.name, 'vi'));
  const attachments = [...r.data.attachments]
    .sort((x, y) => x.created_at.localeCompare(y.created_at))
    .map(toAttachment);
  return { ...toItem(r.data), roster, attachments };
}

/** Teacher: classes that can get an assignment (not ended). */
export async function assignableClasses(): Promise<{ id: string; code: string; name: string }[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from('classes')
    .select('id, code, name')
    .in('status', ['draft', 'open', 'in_progress'])
    .order('code', { ascending: true });
  const rows = checkParse('assignableClasses', z.array(classRef), data ?? []);
  return rows.success ? rows.data : [];
}

// ---------------------------------------------------------------------------
// Student
// ---------------------------------------------------------------------------

const myRow = z.object({
  id: z.uuid(),
  class_code: z.string(),
  class_name: z.string(),
  title: z.string(),
  due_at: z.string().nullable(),
  status: z.enum(ASSIGNMENT_STATUSES),
  published_at: z.string().nullable(),
  submitted_at: z.string().nullable(),
  is_late: z.boolean().nullable(),
  file_count: z.number().int().nullable(),
  max_score: num.nullable(),
  is_graded: z.boolean().nullable(),
  score: num.nullable(),
  has_feedback: z.boolean().nullable(),
});

export type MyAssignment = {
  id: string;
  classCode: string;
  title: string;
  dueAt: string | null;
  status: AssignmentStatus;
  submittedAt: string | null;
  isLate: boolean;
  maxScore: number | null;
  /** Graded: locked for resubmission (the result may not be released yet). */
  isGraded: boolean;
  /** Only after "Chấm xong". */
  score: number | null;
  hasFeedback: boolean;
};

/** Student: published and closed assignments of their active classes. */
export async function getMyAssignments(): Promise<MyAssignment[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('get_my_assignments');
  if (error || !data) return [];
  const rows = checkParse('getMyAssignments', z.array(myRow), data);
  if (!rows.success) return [];
  return rows.data.map((r) => ({
    id: r.id,
    classCode: r.class_code,
    title: r.title,
    dueAt: r.due_at,
    status: r.status,
    submittedAt: r.submitted_at,
    isLate: r.is_late ?? false,
    maxScore: r.max_score,
    isGraded: r.is_graded ?? false,
    score: r.score,
    hasFeedback: r.has_feedback ?? false,
  }));
}

const myDetail = z.object({
  id: z.uuid(),
  class_code: z.string(),
  class_name: z.string(),
  title: z.string(),
  instructions: z.string().nullable(),
  due_at: z.string().nullable(),
  status: z.enum(ASSIGNMENT_STATUSES),
  published_at: z.string().nullable(),
  max_score: num.nullable(),
  attachments: z.array(attachmentRow),
  submission: z
    .object({
      note: z.string().nullable(),
      submitted_at: z.string(),
      is_late: z.boolean(),
      submit_count: z.number().int(),
      is_graded: z.boolean(),
      score: num.nullable(),
      feedback: z.string().nullable(),
      files: z.array(
        z.object({ id: z.uuid(), path: z.string(), file_name: z.string(), size_bytes: z.number() }),
      ),
    })
    .nullable(),
});

export type MyAssignmentDetail = {
  id: string;
  classCode: string;
  className: string;
  title: string;
  instructions: string | null;
  dueAt: string | null;
  status: AssignmentStatus;
  maxScore: number | null;
  attachments: Attachment[];
  submission: {
    note: string | null;
    submittedAt: string;
    isLate: boolean;
    submitCount: number;
    isGraded: boolean;
    /** Score and feedback only after "Chấm xong". */
    score: number | null;
    feedback: string | null;
    files: { id: string; path: string; fileName: string; sizeBytes: number }[];
  } | null;
};

/** Student: one assignment with their own submission, null when not visible. */
export async function getMyAssignment(id: string): Promise<MyAssignmentDetail | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('get_my_assignment', { p_assignment: id });
  if (error || !data) return null;
  const r = checkParse('getMyAssignment', myDetail, data);
  if (!r.success) return null;
  const d = r.data;
  return {
    id: d.id,
    classCode: d.class_code,
    className: d.class_name,
    title: d.title,
    instructions: d.instructions,
    dueAt: d.due_at,
    status: d.status,
    maxScore: d.max_score,
    attachments: d.attachments.map(toAttachment),
    submission: d.submission
      ? {
          note: d.submission.note,
          submittedAt: d.submission.submitted_at,
          isLate: d.submission.is_late,
          submitCount: d.submission.submit_count,
          isGraded: d.submission.is_graded,
          score: d.submission.score,
          feedback: d.submission.feedback,
          files: d.submission.files.map((f) => ({
            id: f.id,
            path: f.path,
            fileName: f.file_name,
            sizeBytes: f.size_bytes,
          })),
        }
      : null,
  };
}
