'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { getActiveStudent, getActiveTeacher } from '@/lib/auth/session';
import { fieldErrors, formText, submittedValues, type FormState } from '@/lib/forms';
import { vi } from '@/lib/i18n/vi';
import { runSafely } from '@/lib/server/safe-action';
import { createClient } from '@/lib/supabase/server';

import { checkSubmissionFile, isSubmissionPathOf, submissionObjectPath } from './logic';
import {
  ASSIGNMENT_FIELDS,
  assignmentIdSchema,
  assignmentInfoSchema,
  prepareSubmissionSchema,
  statusChangeSchema,
  submittedFilesSchema,
} from './schemas';

/**
 * Assignments and submissions (Phase 8c, OD-11). The Teacher writes
 * assignments through RLS; students submit only through submit_assignment().
 * Files go from the browser straight to the private `submissions` bucket with
 * signed upload URLs issued here under the student's session.
 */

const LIST = '/t/assignments';
const BUCKET = 'submissions';
const generic: FormState = { ok: false, message: vi.common.genericError };
const notAllowed: FormState = { ok: false, message: vi.accounts.actions.notAllowed };
const e = vi.assignments.errors;
const se = vi.student.assignments.errors;

function readInfo(formData: FormData) {
  return assignmentInfoSchema.safeParse({
    title: formText(formData, 'title'),
    instructions: formText(formData, 'instructions'),
    dueDate: formText(formData, 'dueDate'),
    dueTime: formText(formData, 'dueTime'),
    scoring: formText(formData, 'scoring') === 'feedback' ? 'feedback' : 'scored',
    maxScore: formText(formData, 'maxScore'),
  });
}

function revalidateAll(id?: string) {
  revalidatePath(LIST, 'layout');
  revalidatePath('/s/assignments', 'layout');
  revalidatePath('/s');
  if (id) revalidatePath(`${LIST}/${id}`);
}

async function createAssignmentImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const values = submittedValues(formData, ASSIGNMENT_FIELDS);
  const classId = z.uuid().safeParse(formText(formData, 'classId'));
  const info = readInfo(formData);
  if (!classId.success || !info.success) {
    const errors = info.success ? {} : fieldErrors(info.error);
    if (!classId.success) errors.classId = e.class;
    return { ok: false, message: null, fieldErrors: errors, values };
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('assignments')
    .insert({
      class_id: classId.data,
      title: info.data.title,
      instructions: info.data.instructions,
      due_at: info.data.dueAt,
      max_score: info.data.maxScore,
      status: formData.get('publish') === 'on' ? 'published' : 'draft',
    })
    .select('id')
    .single();
  if (error?.code === 'JC030') return { ok: false, message: e.classEnded, values };
  if (error || !data) return { ...generic, values };
  const id = (data as { id: string }).id;
  revalidateAll();
  redirect(`${LIST}/${id}`);
}

async function updateAssignmentImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const id = assignmentIdSchema.safeParse(formData.get('assignmentId'));
  if (!id.success) return notAllowed;
  const values = submittedValues(formData, ASSIGNMENT_FIELDS);
  const info = readInfo(formData);
  if (!info.success)
    return { ok: false, message: null, fieldErrors: fieldErrors(info.error), values };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('assignments')
    .update({
      title: info.data.title,
      instructions: info.data.instructions,
      due_at: info.data.dueAt,
      max_score: info.data.maxScore,
    })
    .eq('id', id.data)
    .select('id');
  if (error) return { ...generic, values };
  if (!data?.length) return { ok: false, message: e.notFound };
  revalidateAll(id.data);
  return { ok: true, message: vi.assignments.form.saved };
}

async function setAssignmentStatusImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const parsed = statusChangeSchema.safeParse({
    assignmentId: formData.get('assignmentId'),
    status: formData.get('status'),
  });
  if (!parsed.success) return notAllowed;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('assignments')
    .update({ status: parsed.data.status })
    .eq('id', parsed.data.assignmentId)
    .select('id');
  if (error?.code === 'JC030') return { ok: false, message: e.classEnded };
  if (error?.code === 'JC032') return { ok: false, message: e.transition };
  if (error) return generic;
  if (!data?.length) return { ok: false, message: e.notFound };
  revalidateAll(parsed.data.assignmentId);
  return { ok: true, message: vi.assignments.statusForm.done[parsed.data.status] };
}

async function deleteAssignmentImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const id = assignmentIdSchema.safeParse(formData.get('assignmentId'));
  if (!id.success) return notAllowed;
  const supabase = await createClient();
  // RLS deletes drafts only; anything else matches no row.
  const { data, error } = await supabase
    .from('assignments')
    .delete()
    .eq('id', id.data)
    .select('id');
  if (error) return generic;
  if (!data?.length) return { ok: false, message: e.notDraft };
  revalidateAll();
  redirect(LIST);
}

// ---------------------------------------------------------------------------
// Student
// ---------------------------------------------------------------------------

export type UploadTicket = { path: string; token: string; contentType: string };
export type PrepareSubmissionResult =
  { ok: true; tickets: UploadTicket[] } | { ok: false; message: string };

const fileErrors = { type: se.fileType, size: se.fileSize, name: se.fileName } as const;

/**
 * Step 1: check the new files and issue one signed upload URL per file. The
 * Storage insert policy only signs paths in the student's own folder of an
 * assignment that is still open to them.
 */
async function prepareSubmissionUploadImpl(input: unknown): Promise<PrepareSubmissionResult> {
  if (!(await getActiveStudent())) return { ok: false, message: notAllowed.message ?? '' };
  const parsed = prepareSubmissionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: se.tooMany };
  const checks = parsed.data.files.map((f) => checkSubmissionFile(f));
  for (const c of checks) if (!c.ok) return { ok: false, message: fileErrors[c.error] };

  const supabase = await createClient();
  const { data: me } = await supabase.rpc('get_my_student_profile').maybeSingle();
  const studentId = (me as { id?: string } | null)?.id;
  if (!studentId) return { ok: false, message: notAllowed.message ?? '' };

  const tickets: UploadTicket[] = [];
  const signed = await Promise.all(
    checks.map(async (c) => {
      if (!c.ok) return null;
      const path = submissionObjectPath(
        parsed.data.assignmentId,
        studentId,
        crypto.randomUUID(),
        c.ext,
      );
      const { data, error } = await supabase.storage.from(BUCKET).createSignedUploadUrl(path);
      return error || !data ? null : { path, token: data.token, contentType: c.contentType };
    }),
  );
  for (const t of signed) {
    if (!t) return { ok: false, message: se.closed };
    tickets.push(t);
  }
  return { ok: true, tickets };
}

/** Step 2: save the submission (uploaded files + note), then drop replaced files. */
async function submitAssignmentImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveStudent())) return notAllowed;
  const id = assignmentIdSchema.safeParse(formData.get('assignmentId'));
  if (!id.success) return notAllowed;
  const note = formText(formData, 'note').trim();
  const values = { note };
  if (note.length > 5000)
    return { ok: false, message: null, fieldErrors: { note: se.note }, values };
  let files: z.infer<typeof submittedFilesSchema>;
  try {
    const parsed = submittedFilesSchema.safeParse(JSON.parse(formText(formData, 'files') || '[]'));
    if (!parsed.success) return { ok: false, message: se.tooMany, values };
    files = parsed.data;
  } catch {
    return { ok: false, message: se.upload, values };
  }
  if (files.length === 0 && note === '') return { ok: false, message: se.empty, values };
  if (!files.every((f) => isSubmissionPathOf(id.data, f.path.split('/')[1] ?? '', f.path)))
    return { ok: false, message: se.upload, values };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc('submit_assignment', {
    p_assignment: id.data,
    p_note: note,
    p_files: files,
  });
  if (error?.code === 'JC031') return { ok: false, message: se.closed, values };
  if (error?.code === 'P0002') return { ok: false, message: se.notFound, values };
  if (error?.code === '22023') return { ok: false, message: se.upload, values };
  if (error) return { ...generic, values };
  const removed = (data as string[] | null) ?? [];
  if (removed.length) {
    // Files the student dropped from the submission. A failure only leaves
    // objects that no row points to any more.
    const { error: rmError } = await supabase.storage.from(BUCKET).remove(removed);
    if (rmError)
      console.warn(`[action:submitAssignment] old files not removed — ${rmError.message}`);
  }
  revalidatePath('/s/assignments', 'layout');
  revalidatePath('/s');
  revalidatePath(`${LIST}/${id.data}`);
  return { ok: true, message: vi.student.assignments.form.done };
}

export async function createAssignment(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('createAssignment', generic, () => createAssignmentImpl(formData));
}

export async function updateAssignment(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('updateAssignment', generic, () => updateAssignmentImpl(formData));
}

export async function setAssignmentStatus(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  return runSafely('setAssignmentStatus', generic, () => setAssignmentStatusImpl(formData));
}

export async function deleteAssignment(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('deleteAssignment', generic, () => deleteAssignmentImpl(formData));
}

export async function prepareSubmissionUpload(input: {
  assignmentId: string;
  files: { name: string; size: number }[];
}): Promise<PrepareSubmissionResult> {
  return runSafely('prepareSubmissionUpload', { ok: false, message: se.upload }, () =>
    prepareSubmissionUploadImpl(input),
  );
}

export async function submitAssignment(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('submitAssignment', generic, () => submitAssignmentImpl(formData));
}
