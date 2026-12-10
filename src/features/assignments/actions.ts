'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { getActiveStudent, getActiveTeacher } from '@/lib/auth/session';
import { fieldErrors, formText, submittedValues, type FormState } from '@/lib/forms';
import { vi } from '@/lib/i18n/vi';
import { runSafely } from '@/lib/server/safe-action';
import { createClient } from '@/lib/supabase/server';

import { checkMaterialFile } from '@/features/materials/logic';

import {
  ATTACHMENT_MAX_COUNT,
  attachmentObjectPath,
  checkSubmissionFile,
  isAttachmentPathOf,
  isSubmissionPathOf,
  parseClassIds,
  parseLinks,
  parseScore,
  submissionObjectPath,
} from './logic';
import {
  ASSIGNMENT_FIELDS,
  assignmentIdSchema,
  assignmentInfoSchema,
  prepareAttachmentSchema,
  prepareSubmissionSchema,
  statusChangeSchema,
  submittedFilesSchema,
  uploadedAttachmentsSchema,
} from './schemas';

/**
 * Assignments and submissions (Phase 8c, OD-11). The Teacher writes
 * assignments through RLS; students submit only through submit_assignment().
 * Files go from the browser straight to the private `submissions` bucket with
 * signed upload URLs issued here under the student's session.
 */

const LIST = '/t/assignments';
const BUCKET = 'submissions';
const ATTACH_BUCKET = 'assignments';
const generic: FormState = { ok: false, message: vi.common.genericError };
const notAllowed: FormState = { ok: false, message: vi.accounts.actions.notAllowed };
const e = vi.assignments.errors;
const se = vi.student.assignments.errors;

function readInfo(formData: FormData) {
  return assignmentInfoSchema.safeParse({
    title: formText(formData, 'title'),
    instructions: formText(formData, 'instructions'),
    dueDate: formText(formData, 'dueDate'),
    scoring: formText(formData, 'scoring') === 'feedback' ? 'feedback' : 'scored',
    maxScore: formText(formData, 'maxScore'),
    source: formText(formData, 'source'),
    tags: formText(formData, 'tags'),
  });
}

type Supabase = Awaited<ReturnType<typeof createClient>>;
type UploadedAttachment = z.infer<typeof uploadedAttachmentsSchema>[number];

/**
 * Reads the exercise files (uploaded by the browser, JSON in `attachments`)
 * and links (one per line in `links`) of a form. Checks every file really is
 * in Storage, so no row points to a missing object.
 */
async function readAttachments(
  supabase: Supabase,
  formData: FormData,
): Promise<
  | { ok: true; files: UploadedAttachment[]; urls: string[] }
  | { ok: false; field: 'links' | 'files'; message: string }
> {
  const links = parseLinks(formText(formData, 'links'));
  if (!links.ok) return { ok: false, field: 'links', message: e.links };
  let files: UploadedAttachment[];
  try {
    const parsed = uploadedAttachmentsSchema.safeParse(
      JSON.parse(formText(formData, 'attachments') || '[]'),
    );
    if (!parsed.success) return { ok: false, field: 'files', message: e.tooMany };
    files = parsed.data;
  } catch {
    return { ok: false, field: 'files', message: e.upload };
  }
  if (files.length + links.urls.length > ATTACHMENT_MAX_COUNT)
    return { ok: false, field: 'files', message: e.tooMany };
  for (const f of files) {
    const check = checkMaterialFile({ name: f.fileName, size: f.size });
    if (!check.ok || !isAttachmentPathOf(f.id, f.path))
      return { ok: false, field: 'files', message: e.upload };
  }
  const present = await Promise.all(
    files.map((f) => supabase.storage.from(ATTACH_BUCKET).exists(f.path)),
  );
  if (present.some((r) => !r.data)) return { ok: false, field: 'files', message: e.upload };
  return { ok: true, files, urls: links.urls };
}

/** Inserts the attachment rows; returns the Postgres error code, if any. */
async function insertAttachments(
  supabase: Supabase,
  assignmentId: string,
  files: UploadedAttachment[],
  urls: string[],
): Promise<string | null> {
  const rows: Record<string, unknown>[] = [
    ...files.map((f) => {
      const check = checkMaterialFile({ name: f.fileName, size: f.size });
      return {
        id: f.id,
        assignment_id: assignmentId,
        kind: 'file',
        storage_path: f.path,
        file_name: f.fileName,
        mime_type: check.ok ? check.contentType : 'application/octet-stream',
        size_bytes: f.size,
      };
    }),
    ...urls.map((url) => ({ assignment_id: assignmentId, kind: 'link', url })),
  ];
  if (rows.length === 0) return null;
  // One row at a time keeps the order the teacher chose (created_at).
  for (const row of rows) {
    const { error } = await supabase.from('assignment_attachments').insert(row);
    if (error) return error.code ?? 'error';
  }
  return null;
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
  const picked = formData.getAll('classIds');
  values.classIds = picked.filter((v) => typeof v === 'string').join(',');
  const classIds = parseClassIds(picked);
  const info = readInfo(formData);
  if (!classIds || !info.success) {
    const errors = info.success ? {} : fieldErrors(info.error);
    if (!classIds) errors.classIds = e.class;
    return { ok: false, message: null, fieldErrors: errors, values };
  }
  const supabase = await createClient();
  const attach = await readAttachments(supabase, formData);
  if (!attach.ok)
    return { ok: false, message: null, fieldErrors: { [attach.field]: attach.message }, values };
  const status = formData.get('publish') === 'on' ? 'published' : 'draft';
  // One INSERT statement for every class: all are created or none (e.g. one
  // class has ended → JC030 and nothing is saved).
  const { data, error } = await supabase
    .from('assignments')
    .insert(
      classIds.map((classId) => ({
        class_id: classId,
        title: info.data.title,
        instructions: info.data.instructions,
        due_at: info.data.dueAt,
        max_score: info.data.maxScore,
        source: info.data.source,
        tags: info.data.tags,
        status,
      })),
    )
    .select('id, class_id');
  if (error?.code === 'JC030') return { ok: false, message: e.classEnded, values };
  const rows = (data ?? []) as { id: string; class_id: string }[];
  if (error || rows.length !== classIds.length) return { ...generic, values };
  const ids = classIds.map((c) => rows.find((r) => r.class_id === c)?.id ?? '');
  // The first assignment keeps the uploaded files; the others get copies,
  // since a file belongs to one assignment (deleting it must not touch others).
  const [first, ...others] = ids;
  if (!first || others.some((id) => !id)) return { ...generic, values };
  let attachError = await insertAttachments(supabase, first, attach.files, attach.urls);
  for (const id of others) {
    if (attachError) break;
    const copies = await copyAttachmentFiles(supabase, attach.files);
    attachError = copies
      ? await insertAttachments(supabase, id, copies, attach.urls)
      : 'storage-copy';
  }
  // The assignments exist either way; their pages show what was saved.
  if (attachError) console.warn(`[action:createAssignment] attachments not saved — ${attachError}`);
  revalidateAll();
  redirect(ids.length === 1 ? `${LIST}/${first}` : LIST);
}

/** Copies uploaded exercise files to new attachment ids/paths; null if one fails. */
async function copyAttachmentFiles(
  supabase: Supabase,
  files: UploadedAttachment[],
): Promise<UploadedAttachment[] | null> {
  const out: UploadedAttachment[] = [];
  for (const f of files) {
    const id = crypto.randomUUID();
    const path = attachmentObjectPath(id, f.fileName);
    const { error } = await supabase.storage.from(ATTACH_BUCKET).copy(f.path, path);
    if (error) return null;
    out.push({ ...f, id, path });
  }
  return out;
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
      source: info.data.source,
      tags: info.data.tags,
    })
    .eq('id', id.data)
    .select('id');
  if (error?.code === 'JC034')
    return { ok: false, message: null, fieldErrors: { maxScore: e.maxScoreBelow }, values };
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
  const { data: files } = await supabase
    .from('assignment_attachments')
    .select('storage_path')
    .eq('assignment_id', id.data)
    .not('storage_path', 'is', null);
  // RLS deletes drafts only; anything else matches no row.
  const { data, error } = await supabase
    .from('assignments')
    .delete()
    .eq('id', id.data)
    .select('id');
  if (error) return generic;
  if (!data?.length) return { ok: false, message: e.notDraft };
  const paths = ((files ?? []) as { storage_path: string }[]).map((f) => f.storage_path);
  if (paths.length) await supabase.storage.from(ATTACH_BUCKET).remove(paths);
  revalidateAll();
  redirect(LIST);
}

// ---------------------------------------------------------------------------
// Grading (Phase 8d, OD-11, AC8.4). The RPCs check the teacher role and the
// rules (score 0..max, feedback required when feedback-only).
// ---------------------------------------------------------------------------

async function gradeSubmissionImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const submissionId = z.uuid().safeParse(formData.get('submissionId'));
  const assignmentId = assignmentIdSchema.safeParse(formData.get('assignmentId'));
  if (!submissionId.success || !assignmentId.success) return notAllowed;
  const scored = formData.get('scored') === 'true';
  const scoreText = formText(formData, 'score').trim();
  const feedback = formText(formData, 'feedback').trim();
  const values = { score: scoreText, feedback };
  const errors: Record<string, string> = {};
  const score = scored ? parseScore(scoreText) : null;
  if (scored && score === null) errors.score = e.score;
  if (!scored && feedback === '') errors.feedback = e.feedbackRequired;
  if (feedback.length > 5000) errors.feedback = e.feedback;
  if (Object.keys(errors).length) return { ok: false, message: null, fieldErrors: errors, values };

  const supabase = await createClient();
  const { error } = await supabase.rpc('grade_submission', {
    p_submission: submissionId.data,
    p_score: score,
    p_feedback: feedback,
  });
  if (error?.code === '22023')
    return {
      ok: false,
      message: null,
      fieldErrors: scored ? { score: e.score } : { feedback: e.feedbackRequired },
      values,
    };
  if (error?.code === 'P0002') return { ok: false, message: e.notFound, values };
  if (error) return { ...generic, values };
  revalidateAll(assignmentId.data);
  return { ok: true, message: vi.assignments.grading.saved };
}

async function reopenSubmissionImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const submissionId = z.uuid().safeParse(formData.get('submissionId'));
  const assignmentId = assignmentIdSchema.safeParse(formData.get('assignmentId'));
  if (!submissionId.success || !assignmentId.success) return notAllowed;
  const supabase = await createClient();
  const { error } = await supabase.rpc('reopen_submission', { p_submission: submissionId.data });
  if (error?.code === 'P0002') return { ok: false, message: e.notFound };
  if (error) return generic;
  revalidateAll(assignmentId.data);
  return { ok: true, message: vi.assignments.grading.reopened };
}

async function releaseResultsImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const id = assignmentIdSchema.safeParse(formData.get('assignmentId'));
  if (!id.success) return notAllowed;
  const supabase = await createClient();
  const { error } = await supabase.rpc('release_results', { p_assignment: id.data });
  if (error?.code === 'P0002') return { ok: false, message: e.notFound };
  if (error) return generic;
  revalidateAll(id.data);
  return { ok: true, message: vi.assignments.release.done };
}

// ---------------------------------------------------------------------------
// Exercise attachments (teacher)
// ---------------------------------------------------------------------------

export type AttachmentTicket = { id: string; path: string; token: string; contentType: string };
export type PrepareAttachmentResult =
  { ok: true; tickets: AttachmentTicket[] } | { ok: false; message: string };

const attachFileErrors = { type: e.fileType, size: e.fileSize, name: e.fileName } as const;

/** Step 1 of an exercise upload: check the files, issue signed upload URLs. */
async function prepareAttachmentUploadImpl(input: unknown): Promise<PrepareAttachmentResult> {
  if (!(await getActiveTeacher())) return { ok: false, message: notAllowed.message ?? '' };
  const parsed = prepareAttachmentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: e.tooMany };
  for (const f of parsed.data.files) {
    const c = checkMaterialFile(f);
    if (!c.ok) return { ok: false, message: attachFileErrors[c.error] };
  }
  const supabase = await createClient();
  const signed = await Promise.all(
    parsed.data.files.map(async (f) => {
      const c = checkMaterialFile(f);
      if (!c.ok) return null;
      const id = crypto.randomUUID();
      const path = attachmentObjectPath(id, f.name);
      const { data, error } = await supabase.storage
        .from(ATTACH_BUCKET)
        .createSignedUploadUrl(path);
      return error || !data ? null : { id, path, token: data.token, contentType: c.contentType };
    }),
  );
  if (signed.some((t) => !t)) return { ok: false, message: e.upload };
  return { ok: true, tickets: signed as AttachmentTicket[] };
}

/** Step 2 on the detail page: add uploaded files and/or links. */
async function addAttachmentsImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const id = assignmentIdSchema.safeParse(formData.get('assignmentId'));
  if (!id.success) return notAllowed;
  const values = { links: formText(formData, 'links') };
  const supabase = await createClient();
  const attach = await readAttachments(supabase, formData);
  if (!attach.ok)
    return { ok: false, message: null, fieldErrors: { [attach.field]: attach.message }, values };
  if (attach.files.length + attach.urls.length === 0)
    return { ok: false, message: vi.assignments.attachments.nothing, values };
  const code = await insertAttachments(supabase, id.data, attach.files, attach.urls);
  if (code === '22023') return { ok: false, message: e.tooMany, values };
  if (code === '23503') return { ok: false, message: e.notFound };
  if (code) return { ...generic, values };
  revalidateAll(id.data);
  return { ok: true, message: vi.assignments.attachments.added };
}

async function removeAttachmentImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const id = z.uuid().safeParse(formData.get('attachmentId'));
  if (!id.success) return notAllowed;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('assignment_attachments')
    .delete()
    .eq('id', id.data)
    .select('assignment_id, storage_path');
  if (error) return generic;
  const row = (data as { assignment_id: string; storage_path: string | null }[] | null)?.[0];
  if (!row) return { ok: false, message: e.notFound };
  if (row.storage_path) {
    const { error: rmError } = await supabase.storage
      .from(ATTACH_BUCKET)
      .remove([row.storage_path]);
    if (rmError) console.warn(`[action:removeAttachment] file not removed — ${rmError.message}`);
  }
  revalidateAll(row.assignment_id);
  return { ok: true, message: vi.assignments.attachments.removed };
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
  if (error?.code === 'JC033') return { ok: false, message: se.graded, values };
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

export async function gradeSubmission(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('gradeSubmission', generic, () => gradeSubmissionImpl(formData));
}

export async function reopenSubmission(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('reopenSubmission', generic, () => reopenSubmissionImpl(formData));
}

export async function releaseResults(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('releaseResults', generic, () => releaseResultsImpl(formData));
}

export async function prepareAttachmentUpload(input: {
  files: { name: string; size: number }[];
}): Promise<PrepareAttachmentResult> {
  return runSafely('prepareAttachmentUpload', { ok: false, message: e.upload }, () =>
    prepareAttachmentUploadImpl(input),
  );
}

export async function addAttachments(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('addAttachments', generic, () => addAttachmentsImpl(formData));
}

export async function removeAttachment(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('removeAttachment', generic, () => removeAttachmentImpl(formData));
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
