'use server';

import { revalidatePath } from 'next/cache';
import { redirect, unstable_rethrow } from 'next/navigation';
import { z } from 'zod';

import { BAN_FOREVER } from '@/features/accounts/logic';
import { provisionStudentLogin } from '@/features/accounts/provision';
import { getActiveStudent, getActiveTeacher } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';
import { submittedValues } from '@/lib/forms';
import { runSafely } from '@/lib/server/safe-action';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';

import { AVATAR_CONTENT_TYPE, avatarObjectPath, avatarProblem, sniffImageType } from './logic';
import {
  fieldErrors,
  loginEmailSchema,
  myNameSchema,
  studentFormSchema,
  studentIdSchema,
} from './schemas';

/**
 * Student records (Phase 3a, OD-25, OD-31). Teacher actions run under the
 * teacher's session (RLS: teacher only); the admin client is used only inside
 * provisionStudentLogin and, for erasure (OD-19), to replace an erased login's
 * e-mail — both after getActiveTeacher(). Student actions go through
 * SECURITY DEFINER RPCs that act on the caller only.
 */

export type StudentActionState = {
  ok: boolean;
  message: string | null;
  fieldErrors?: Record<string, string>;
  /** Shown once to the teacher, never stored or logged. */
  tempPassword?: string;
  studentId?: string;
  /**
   * What the user typed, returned with field errors: React 19 resets a form
   * after its action runs, so inputs take these back as default values.
   */
  values?: Record<string, string>;
};

const LIST = '/t/students';
const generic: StudentActionState = { ok: false, message: vi.common.genericError };
const notAllowed: StudentActionState = { ok: false, message: vi.accounts.actions.notAllowed };
const e = vi.students.errors;

function formValues(formData: FormData) {
  const get = (k: string) => {
    const v = formData.get(k);
    return typeof v === 'string' ? v : undefined;
  };
  return {
    fullName: get('fullName') ?? '',
    email: get('email'),
    phone: get('phone'),
    dateOfBirth: get('dateOfBirth'),
    notes: get('notes'),
    createAccount: get('createAccount'),
  };
}

const STUDENT_FIELDS = ['fullName', 'email', 'phone', 'dateOfBirth', 'notes', 'createAccount'];

const isUniqueViolation = (code: string | undefined) => code === '23505';

// ---------------------------------------------------------------------------
// Teacher
// ---------------------------------------------------------------------------

async function createStudentImpl(formData: FormData): Promise<StudentActionState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const parsed = studentFormSchema.safeParse(formValues(formData));
  const values = submittedValues(formData, STUDENT_FIELDS);
  if (!parsed.success)
    return { ok: false, message: null, fieldErrors: fieldErrors(parsed.error), values };
  const v = parsed.data;

  const supabase = await createClient();
  const { data: created, error } = await supabase
    .from('students')
    .insert({
      full_name: v.fullName,
      email: v.email,
      phone: v.phone,
      date_of_birth: v.dateOfBirth,
      notes: v.notes,
    })
    .select('id')
    .single();
  if (error || !created) {
    if (isUniqueViolation(error?.code))
      return { ok: false, message: null, fieldErrors: { email: e.emailTaken }, values };
    return { ...generic, values };
  }
  const studentId = (created as { id: string }).id;
  revalidatePath(LIST, 'layout');

  if (!v.createAccount || !v.email) {
    redirect(`${LIST}/${studentId}`);
  }

  // The student row is already saved. If creating the login throws (for example the
  // SUPABASE_SECRET_KEY secret is missing on the Worker), say so and link to the
  // record instead of the generic error that hides the saved student.
  let login: Awaited<ReturnType<typeof provisionStudentLogin>>;
  try {
    login = await provisionStudentLogin(supabase, {
      studentId,
      email: v.email,
      fullName: v.fullName,
    });
  } catch (error) {
    unstable_rethrow(error);
    const reason = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    console.error(`[action:createStudent] account provisioning failed — ${reason}`);
    login = { ok: false, reason: 'failed' };
  }
  revalidatePath(LIST, 'layout');
  if (!login.ok) {
    return { ok: false, message: vi.students.form.createdAccountFailed(v.fullName), studentId };
  }
  return {
    ok: true,
    message: vi.students.form.createdWithAccount(v.fullName),
    tempPassword: login.tempPassword,
    studentId,
  };
}

async function updateStudentImpl(formData: FormData): Promise<StudentActionState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const id = studentIdSchema.safeParse(formData.get('studentId'));
  if (!id.success) return notAllowed;
  const parsed = studentFormSchema.safeParse({ ...formValues(formData), createAccount: undefined });
  const values = submittedValues(formData, STUDENT_FIELDS);
  if (!parsed.success)
    return { ok: false, message: null, fieldErrors: fieldErrors(parsed.error), values };
  const v = parsed.data;

  const supabase = await createClient();
  const { data: current } = await supabase
    .from('students')
    .select('profile_id, email')
    .eq('id', id.data)
    .maybeSingle();
  if (!current) return { ok: false, message: e.notFound };
  const row = current as { profile_id: string | null; email: string | null };

  // The login email lives in Supabase Auth too: it is not changed from here.
  const email = row.profile_id ? row.email : v.email;
  const { error } = await supabase
    .from('students')
    .update({
      full_name: v.fullName,
      email,
      phone: v.phone,
      date_of_birth: v.dateOfBirth,
      notes: v.notes,
    })
    .eq('id', id.data);
  if (error) {
    if (isUniqueViolation(error.code))
      return { ok: false, message: null, fieldErrors: { email: e.emailTaken }, values };
    return { ...generic, values };
  }
  revalidatePath(LIST, 'layout');
  return { ok: true, message: vi.students.form.saved };
}

const recordActiveSchema = z.object({
  studentId: studentIdSchema,
  active: z.enum(['true', 'false']).transform((v) => v === 'true'),
});

/** Records WITHOUT a login only; a login is locked/unlocked with setStudentActive (accounts). */
async function setStudentRecordActiveImpl(formData: FormData): Promise<StudentActionState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const parsed = recordActiveSchema.safeParse({
    studentId: formData.get('studentId'),
    active: formData.get('active'),
  });
  if (!parsed.success) return notAllowed;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('students')
    .update({ status: parsed.data.active ? 'active' : 'inactive' })
    .eq('id', parsed.data.studentId)
    .is('profile_id', null)
    .select('full_name');
  if (error) return generic;
  const name = (data as { full_name: string }[] | null)?.[0]?.full_name;
  if (!name) return notAllowed;
  revalidatePath(LIST, 'layout');
  return {
    ok: true,
    message: parsed.data.active
      ? vi.students.record.reactivated(name)
      : vi.students.record.deactivated(name),
  };
}

async function createLoginForStudentImpl(formData: FormData): Promise<StudentActionState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const id = studentIdSchema.safeParse(formData.get('studentId'));
  if (!id.success) return notAllowed;
  const values = submittedValues(formData, ['email']);
  const email = loginEmailSchema.safeParse(formData.get('email') ?? '');
  if (!email.success) return { ok: false, message: null, fieldErrors: { email: e.email }, values };

  const supabase = await createClient();
  const { data: current } = await supabase
    .from('students')
    .select('full_name, profile_id, status')
    .eq('id', id.data)
    .maybeSingle();
  const row = current as { full_name: string; profile_id: string | null; status: string } | null;
  if (!row || row.profile_id || row.status !== 'active') return notAllowed;

  const login = await provisionStudentLogin(supabase, {
    studentId: id.data,
    email: email.data,
    fullName: row.full_name,
  });
  // No revalidatePath here: a refresh would swap this form for the account
  // actions before the teacher sees the temporary password. The form's "Xong"
  // button refreshes the page once the password has been noted.
  if (!login.ok) {
    return login.reason === 'emailTaken'
      ? { ok: false, message: null, fieldErrors: { email: vi.accounts.create.emailTaken }, values }
      : { ...generic, values };
  }
  return {
    ok: true,
    message: vi.accounts.create.success(row.full_name),
    tempPassword: login.tempPassword,
  };
}

// ---------------------------------------------------------------------------
// Student (own record only — the RPCs act on auth.uid())
// ---------------------------------------------------------------------------

const ACCOUNT_PAGE = '/s';

async function updateMyNameImpl(formData: FormData): Promise<StudentActionState> {
  if (!(await getActiveStudent())) return notAllowed;
  const values = submittedValues(formData, ['fullName']);
  const parsed = myNameSchema.safeParse(formData.get('fullName') ?? '');
  if (!parsed.success)
    return { ok: false, message: null, fieldErrors: { fullName: e.name }, values };
  const supabase = await createClient();
  const { error } = await supabase.rpc('update_my_name', { p_full_name: parsed.data });
  if (error) return { ...generic, values };
  revalidatePath(ACCOUNT_PAGE, 'layout');
  return { ok: true, message: vi.student.account.nameSaved };
}

async function uploadMyAvatarImpl(formData: FormData): Promise<StudentActionState> {
  const user = await getActiveStudent();
  if (!user) return notAllowed;
  const file = formData.get('avatar');
  const a = vi.student.account;
  if (!(file instanceof File)) return { ok: false, message: a.avatarEmpty };

  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const problem = avatarProblem(file.size, head);
  if (problem)
    return {
      ok: false,
      message:
        problem === 'empty'
          ? a.avatarEmpty
          : problem === 'tooLarge'
            ? a.avatarTooLarge
            : a.avatarType,
    };
  const ext = sniffImageType(head)!;

  const supabase = await createClient();
  const path = avatarObjectPath(user.id, crypto.randomUUID(), ext);
  const { error: uploadError } = await supabase.storage
    .from('avatars')
    .upload(path, file, { contentType: AVATAR_CONTENT_TYPE[ext], upsert: false });
  if (uploadError) return generic;

  const { data: oldPath, error } = await supabase.rpc('set_my_avatar', { p_path: path });
  if (error) {
    await supabase.storage.from('avatars').remove([path]);
    return generic;
  }
  if (typeof oldPath === 'string' && oldPath) {
    await supabase.storage.from('avatars').remove([oldPath]);
  }
  revalidatePath(ACCOUNT_PAGE, 'layout');
  return { ok: true, message: a.avatarSaved };
}

async function removeMyAvatarImpl(): Promise<StudentActionState> {
  if (!(await getActiveStudent())) return notAllowed;
  const supabase = await createClient();
  const { data: oldPath, error } = await supabase.rpc('set_my_avatar', { p_path: null });
  if (error) return generic;
  if (typeof oldPath === 'string' && oldPath) {
    await supabase.storage.from('avatars').remove([oldPath]);
  }
  revalidatePath(ACCOUNT_PAGE, 'layout');
  return { ok: true, message: vi.student.account.avatarRemoved };
}

const eraseSchema = z.object({
  studentId: studentIdSchema,
  confirm: z.literal('on'),
});

const erasedRow = z.object({ profile_id: z.uuid().nullable(), avatar_path: z.string().nullable() });

/** E-mail given to an erased login: unique, not deliverable (RFC 2606 `.invalid`). */
const erasedLoginEmail = (profileId: string) => `erased-${profileId}@erased.invalid`;

/**
 * OD-19: erase a stopped student's personal data. The RPC checks the rules and
 * anonymizes the rows; then the avatar file is deleted (teacher storage
 * policy) and the login's e-mail is replaced and kept locked (Auth admin API).
 * The RPC is idempotent, so a failed last step is fixed by submitting again.
 */
async function eraseStudentDataImpl(formData: FormData): Promise<StudentActionState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const er = vi.students.erase.errors;
  const id = studentIdSchema.safeParse(formData.get('studentId'));
  if (!id.success) return notAllowed;
  const parsed = eraseSchema.safeParse({
    studentId: id.data,
    confirm: formData.get('confirm'),
  });
  if (!parsed.success) return { ok: false, message: er.confirm };

  const supabase = await createClient();
  // Homework files (Phase 8c): the erasure removes their rows, so read the
  // paths first and delete the objects once it has succeeded.
  const { data: files } = await supabase
    .from('submission_files')
    .select('storage_path, submission:submissions!inner(student_id)')
    .eq('submission.student_id', parsed.data.studentId);
  const submissionPaths = ((files ?? []) as { storage_path: string }[]).map((f) => f.storage_path);
  const { data, error } = await supabase
    .rpc('erase_student_data', { p_student_id: parsed.data.studentId })
    .maybeSingle();
  if (error) {
    if (error.code === '22023') return { ok: false, message: er.notStopped };
    if (error.code === 'JC020') return { ok: false, message: er.stillEnrolled };
    if (error.code === 'JC021') return { ok: false, message: er.outstanding };
    if (error.code === 'P0002' || error.code === '42501') return notAllowed;
    return generic;
  }
  const row = erasedRow.safeParse(data);
  if (!row.success) return generic;

  if (row.data.avatar_path) {
    await supabase.storage.from('avatars').remove([row.data.avatar_path]);
  }
  if (submissionPaths.length) {
    await supabase.storage.from('submissions').remove(submissionPaths);
  }
  if (row.data.profile_id) {
    const admin = createAdminClient();
    const { error: authError } = await admin.auth.admin.updateUserById(row.data.profile_id, {
      email: erasedLoginEmail(row.data.profile_id),
      email_confirm: true,
      user_metadata: { display_name: null }, // GoTrue merges metadata; null removes the key
      ban_duration: BAN_FOREVER,
    });
    if (authError) {
      revalidatePath(LIST, 'layout');
      return { ok: false, message: er.login };
    }
  }
  revalidatePath(LIST, 'layout');
  return { ok: true, message: vi.students.erase.done };
}

// ---------------------------------------------------------------------------
// Exported actions (runSafely: unexpected errors → generic message + log)
// ---------------------------------------------------------------------------

export async function createStudent(
  _prev: StudentActionState,
  formData: FormData,
): Promise<StudentActionState> {
  return runSafely('createStudent', generic, () => createStudentImpl(formData));
}

export async function updateStudent(
  _prev: StudentActionState,
  formData: FormData,
): Promise<StudentActionState> {
  return runSafely('updateStudent', generic, () => updateStudentImpl(formData));
}

export async function setStudentRecordActive(
  _prev: StudentActionState,
  formData: FormData,
): Promise<StudentActionState> {
  return runSafely('setStudentRecordActive', generic, () => setStudentRecordActiveImpl(formData));
}

export async function createLoginForStudent(
  _prev: StudentActionState,
  formData: FormData,
): Promise<StudentActionState> {
  return runSafely('createLoginForStudent', generic, () => createLoginForStudentImpl(formData));
}

export async function updateMyName(
  _prev: StudentActionState,
  formData: FormData,
): Promise<StudentActionState> {
  return runSafely('updateMyName', generic, () => updateMyNameImpl(formData));
}

export async function uploadMyAvatar(
  _prev: StudentActionState,
  formData: FormData,
): Promise<StudentActionState> {
  return runSafely('uploadMyAvatar', generic, () => uploadMyAvatarImpl(formData));
}

export async function removeMyAvatar(): Promise<StudentActionState> {
  return runSafely('removeMyAvatar', generic, () => removeMyAvatarImpl());
}

export async function eraseStudentData(
  _prev: StudentActionState,
  formData: FormData,
): Promise<StudentActionState> {
  return runSafely('eraseStudentData', generic, () => eraseStudentDataImpl(formData));
}
