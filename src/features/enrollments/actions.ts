'use server';

import { revalidatePath } from 'next/cache';

import { getActiveStudent, getActiveTeacher } from '@/lib/auth/session';
import { formText, type FormState } from '@/lib/forms';
import { vi } from '@/lib/i18n/vi';
import { runSafely } from '@/lib/server/safe-action';
import { createClient } from '@/lib/supabase/server';

import { enrollmentErrorOf, parseReason } from './logic';
import { allowOverSchema, uuidSchema } from './schemas';

/**
 * Enrollments (Phase 4a): teacher side. Every write is a SECURITY DEFINER
 * function that re-checks the teacher, the class status, duplicates and the
 * seat count under a row lock (migration 20261210000000).
 */

const t = vi.enrollments;
const generic: FormState = { ok: false, message: vi.common.genericError };
const notAllowed: FormState = { ok: false, message: vi.accounts.actions.notAllowed };

function failure(code: string | undefined): FormState {
  return { ok: false, message: t.errors[enrollmentErrorOf(code)] };
}

/** Class full: the message plus what the confirmation button needs to retry. */
function fullState(extra: Record<string, string>): FormState {
  return { ok: false, message: t.errors.full, values: { confirm: '1', ...extra } };
}

function refresh() {
  // Class pages, the requests page, student pages and the dashboard count.
  revalidatePath('/t', 'layout');
}

function allowOver(formData: FormData): boolean {
  const r = allowOverSchema.safeParse(formData.get('allowOver'));
  return r.success && r.data;
}

async function enrollStudentImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const classId = uuidSchema.safeParse(formData.get('classId'));
  if (!classId.success) return notAllowed;
  const studentId = uuidSchema.safeParse(formData.get('studentId'));
  if (!studentId.success)
    return { ok: false, message: null, fieldErrors: { studentId: t.add.pick } };

  const supabase = await createClient();
  const { error } = await supabase.rpc('teacher_enroll_student', {
    p_class_id: classId.data,
    p_student_id: studentId.data,
    p_allow_over_capacity: allowOver(formData),
  });
  if (error) {
    if (error.code === 'JC001') return fullState({ studentId: studentId.data });
    return failure(error.code);
  }
  refresh();
  return { ok: true, message: t.add.done };
}

async function approveRequestImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const id = uuidSchema.safeParse(formData.get('requestId'));
  if (!id.success) return notAllowed;
  const supabase = await createClient();
  const { error } = await supabase.rpc('approve_enrollment_request', {
    p_request_id: id.data,
    p_allow_over_capacity: allowOver(formData),
  });
  if (error) {
    if (error.code === 'JC001') return fullState({});
    return failure(error.code);
  }
  refresh();
  return { ok: true, message: t.requests.approved };
}

async function rejectRequestImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const id = uuidSchema.safeParse(formData.get('requestId'));
  if (!id.success) return notAllowed;
  const reason = parseReason(formText(formData, 'reason'));
  if (reason === 'invalid')
    return { ok: false, message: null, fieldErrors: { reason: t.errors.reason } };
  const supabase = await createClient();
  const { error } = await supabase.rpc('reject_enrollment_request', {
    p_request_id: id.data,
    p_reason: reason,
  });
  if (error) return failure(error.code);
  refresh();
  return { ok: true, message: t.requests.rejected };
}

async function withdrawEnrollmentImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const id = uuidSchema.safeParse(formData.get('enrollmentId'));
  if (!id.success) return notAllowed;
  const reason = parseReason(formText(formData, 'reason'));
  if (reason === 'invalid')
    return { ok: false, message: null, fieldErrors: { reason: t.errors.reason } };
  const supabase = await createClient();
  const { error } = await supabase.rpc('withdraw_enrollment', {
    p_enrollment_id: id.data,
    p_reason: reason,
  });
  if (error) return failure(error.code);
  refresh();
  return { ok: true, message: t.roster.withdrawn };
}

async function deleteEnrollmentImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const id = uuidSchema.safeParse(formData.get('enrollmentId'));
  if (!id.success) return notAllowed;
  const supabase = await createClient();
  const { error } = await supabase.rpc('delete_enrollment_mistake', { p_enrollment_id: id.data });
  if (error) return failure(error.code);
  refresh();
  return { ok: true, message: t.roster.deleted };
}

export async function enrollStudent(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('enrollStudent', generic, () => enrollStudentImpl(formData));
}

export async function approveRequest(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('approveRequest', generic, () => approveRequestImpl(formData));
}

export async function rejectRequest(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('rejectRequest', generic, () => rejectRequestImpl(formData));
}

export async function withdrawEnrollment(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('withdrawEnrollment', generic, () => withdrawEnrollmentImpl(formData));
}

export async function deleteEnrollment(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('deleteEnrollment', generic, () => deleteEnrollmentImpl(formData));
}

// ---------------------------------------------------------------------------
// Student side (Phase 4b): ask to join, cancel own pending request.
// ---------------------------------------------------------------------------

const STUDENT_PAGES = '/s';

async function requestEnrollmentImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveStudent())) return notAllowed;
  const classId = uuidSchema.safeParse(formData.get('classId'));
  if (!classId.success) return notAllowed;
  const note = parseReason(formText(formData, 'note'));
  if (note === 'invalid')
    return {
      ok: false,
      message: null,
      fieldErrors: { note: t.errors.note },
      values: { note: formText(formData, 'note') },
    };
  const supabase = await createClient();
  const { error } = await supabase.rpc('request_enrollment', {
    p_class_id: classId.data,
    p_note: note,
  });
  if (error) {
    if (error.code === '23505') return { ok: false, message: t.errors.alreadyPending };
    return failure(error.code);
  }
  revalidatePath(STUDENT_PAGES, 'layout');
  return { ok: true, message: vi.student.classes.requested };
}

async function cancelMyRequestImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveStudent())) return notAllowed;
  const id = uuidSchema.safeParse(formData.get('requestId'));
  if (!id.success) return notAllowed;
  const supabase = await createClient();
  const { error } = await supabase.rpc('cancel_my_enrollment_request', { p_request_id: id.data });
  if (error) return failure(error.code);
  revalidatePath(STUDENT_PAGES, 'layout');
  return { ok: true, message: vi.student.classes.cancelled };
}

export async function requestEnrollment(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('requestEnrollment', generic, () => requestEnrollmentImpl(formData));
}

export async function cancelMyRequest(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('cancelMyRequest', generic, () => cancelMyRequestImpl(formData));
}
