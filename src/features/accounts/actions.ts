'use server';

import { revalidatePath } from 'next/cache';

import { getCurrentUser } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { runSafely } from '@/lib/server/safe-action';

import { generateTempPassword } from './logic';
import { createStudentAccountSchema, profileIdSchema, setActiveSchema } from './schemas';

/**
 * Teacher-provisioned accounts (OD-14, ADR-012).
 *
 * The admin client bypasses RLS, so these actions are the ONLY guard in front
 * of it: every action first checks that the caller is an active teacher (role
 * read from `profiles` under the caller's own session), and every change that
 * does not need the Auth admin API goes through the teacher's session so RLS
 * still applies.
 */

export type AccountActionState = {
  ok: boolean;
  message: string | null;
  /** Shown once to the teacher, never stored or logged. */
  tempPassword?: string;
};

const PATH = '/t/students';
const BAN_FOREVER = '876000h'; // ~100 years

const randomBytes = (n: number) => crypto.getRandomValues(new Uint8Array(n));

async function requireTeacher() {
  const user = await getCurrentUser();
  if (!user || user.role !== 'teacher' || user.mustChangePassword) return null;
  return user;
}

const notAllowed: AccountActionState = { ok: false, message: vi.accounts.actions.notAllowed };
const unexpected: AccountActionState = { ok: false, message: vi.common.genericError };

/** Loads a STUDENT profile visible to the teacher's session (never another teacher). */
async function loadStudentProfile(profileId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from('profiles')
    .select('id, role, display_name')
    .eq('id', profileId)
    .maybeSingle();
  if (!data || data.role !== 'student') return null;
  return { supabase, profile: data as { id: string; role: string; display_name: string } };
}

async function createStudentAccountImpl(formData: FormData): Promise<AccountActionState> {
  if (!(await requireTeacher())) return notAllowed;

  const parsed = createStudentAccountSchema.safeParse({
    fullName: formData.get('fullName') ?? '',
    email: formData.get('email') ?? '',
  });
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path[0];
    return {
      ok: false,
      message: field === 'email' ? vi.accounts.create.invalidEmail : vi.accounts.create.invalidName,
    };
  }
  const { fullName, email } = parsed.data;
  const supabase = await createClient();

  // Friendly duplicate check first (the DB unique index is the real guard).
  const { data: existing } = await supabase
    .from('students')
    .select('id')
    .eq('email', email) // stored lower-case by this action and the seed
    .limit(1);
  if (existing && existing.length > 0) return { ok: false, message: vi.accounts.create.emailTaken };

  const tempPassword = generateTempPassword(randomBytes);
  const admin = createAdminClient();
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    password: tempPassword,
    email_confirm: true,
    user_metadata: { display_name: fullName },
  });
  if (createError || !created.user) {
    return {
      ok: false,
      message:
        createError?.code === 'email_exists'
          ? vi.accounts.create.emailTaken
          : vi.common.genericError,
    };
  }

  // The auth trigger created the profile (role student, must_change_password).
  const { error: insertError } = await supabase.from('students').insert({
    profile_id: created.user.id,
    full_name: fullName,
    email,
  });
  if (insertError) {
    // Profiles cannot be deleted (history); lock the orphan account instead.
    await admin.auth.admin.updateUserById(created.user.id, { ban_duration: BAN_FOREVER });
    await supabase.from('profiles').update({ status: 'inactive' }).eq('id', created.user.id);
    return { ok: false, message: vi.common.genericError };
  }

  revalidatePath(PATH);
  return { ok: true, message: vi.accounts.create.success(fullName), tempPassword };
}

async function resetStudentPasswordImpl(formData: FormData): Promise<AccountActionState> {
  if (!(await requireTeacher())) return notAllowed;
  const parsed = profileIdSchema.safeParse({ profileId: formData.get('profileId') });
  if (!parsed.success) return notAllowed;

  const target = await loadStudentProfile(parsed.data.profileId);
  if (!target) return notAllowed;

  const tempPassword = generateTempPassword(randomBytes);
  const admin = createAdminClient();
  const { error } = await admin.auth.admin.updateUserById(target.profile.id, {
    password: tempPassword,
  });
  if (error) return { ok: false, message: vi.common.genericError };

  const { error: flagError } = await target.supabase
    .from('profiles')
    .update({ must_change_password: true })
    .eq('id', target.profile.id);
  if (flagError) return { ok: false, message: vi.common.genericError };

  revalidatePath(PATH);
  return {
    ok: true,
    message: vi.accounts.actions.resetDone(target.profile.display_name),
    tempPassword,
  };
}

async function setStudentActiveImpl(formData: FormData): Promise<AccountActionState> {
  if (!(await requireTeacher())) return notAllowed;
  const parsed = setActiveSchema.safeParse({
    profileId: formData.get('profileId'),
    active: formData.get('active'),
  });
  if (!parsed.success) return notAllowed;
  const { profileId, active } = parsed.data;

  const target = await loadStudentProfile(profileId);
  if (!target) return notAllowed;

  const status = active ? 'active' : 'inactive';
  const { error: profileError } = await target.supabase
    .from('profiles')
    .update({ status })
    .eq('id', profileId);
  if (profileError) return { ok: false, message: vi.common.genericError };
  await target.supabase.from('students').update({ status }).eq('profile_id', profileId);

  // Stop new sign-ins / token refreshes too (RLS already denies data access).
  const admin = createAdminClient();
  const { error: banError } = await admin.auth.admin.updateUserById(profileId, {
    ban_duration: active ? 'none' : BAN_FOREVER,
  });
  if (banError) return { ok: false, message: vi.common.genericError };

  revalidatePath(PATH);
  const name = target.profile.display_name;
  return {
    ok: true,
    message: active ? vi.accounts.actions.reactivated(name) : vi.accounts.actions.deactivated(name),
  };
}

export async function createStudentAccount(
  _prev: AccountActionState,
  formData: FormData,
): Promise<AccountActionState> {
  return runSafely('createStudentAccount', unexpected, () => createStudentAccountImpl(formData));
}

export async function resetStudentPassword(
  _prev: AccountActionState,
  formData: FormData,
): Promise<AccountActionState> {
  return runSafely('resetStudentPassword', unexpected, () => resetStudentPasswordImpl(formData));
}

export async function setStudentActive(
  _prev: AccountActionState,
  formData: FormData,
): Promise<AccountActionState> {
  return runSafely('setStudentActive', unexpected, () => setStudentActiveImpl(formData));
}
