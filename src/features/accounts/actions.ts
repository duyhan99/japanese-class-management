'use server';

import { revalidatePath } from 'next/cache';

import { getActiveTeacher } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { runSafely } from '@/lib/server/safe-action';

import { BAN_FOREVER, generateTempPassword } from './logic';
import {
  AVATAR_CONTENT_TYPE,
  avatarObjectPath,
  avatarProblem,
  sniffImageType,
} from '@/features/students/logic';
import { myNameSchema } from '@/features/students/schemas';

import { profileIdSchema, setActiveSchema } from './schemas';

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

const randomBytes = (n: number) => crypto.getRandomValues(new Uint8Array(n));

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

async function resetStudentPasswordImpl(formData: FormData): Promise<AccountActionState> {
  if (!(await getActiveTeacher())) return notAllowed;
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

  revalidatePath(PATH, 'layout');
  return {
    ok: true,
    message: vi.accounts.actions.resetDone(target.profile.display_name),
    tempPassword,
  };
}

async function setStudentActiveImpl(formData: FormData): Promise<AccountActionState> {
  if (!(await getActiveTeacher())) return notAllowed;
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

  revalidatePath(PATH, 'layout');
  const name = target.profile.display_name;
  return {
    ok: true,
    message: active ? vi.accounts.actions.reactivated(name) : vi.accounts.actions.deactivated(name),
  };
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

// ---------------------------------------------------------------------------
// Teacher's own display name (session client: RLS lets the teacher update
// profiles, the column grant limits it to display_name & co.; no admin key).
// ---------------------------------------------------------------------------

export type NameActionState = { ok: boolean; message: string | null; error?: string };

async function updateMyDisplayNameImpl(
  _prev: NameActionState,
  formData: FormData,
): Promise<NameActionState> {
  const user = await getActiveTeacher();
  if (!user) return notAllowed;
  const parsed = myNameSchema.safeParse(formData.get('displayName') ?? '');
  if (!parsed.success) return { ok: false, message: null, error: vi.teacher.account.nameError };
  const supabase = await createClient();
  const { error } = await supabase
    .from('profiles')
    .update({ display_name: parsed.data })
    .eq('id', user.id);
  if (error) return unexpected;
  revalidatePath('/t', 'layout');
  return { ok: true, message: vi.teacher.account.saved };
}

export async function updateMyDisplayName(
  prev: NameActionState,
  formData: FormData,
): Promise<NameActionState> {
  return runSafely('updateMyDisplayName', unexpected, () =>
    updateMyDisplayNameImpl(prev, formData),
  );
}

// ---------------------------------------------------------------------------
// The teacher's own avatar (same bucket and RPC as a student's, OD-31).
// ---------------------------------------------------------------------------

async function uploadMyAvatarImpl(formData: FormData): Promise<AccountActionState> {
  const user = await getActiveTeacher();
  if (!user) return notAllowed;
  const a = vi.teacher.account;
  const file = formData.get('avatar');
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
  if (uploadError) return unexpected;

  const { data: oldPath, error } = await supabase.rpc('set_my_avatar', { p_path: path });
  if (error) {
    await supabase.storage.from('avatars').remove([path]);
    return unexpected;
  }
  if (typeof oldPath === 'string' && oldPath) {
    await supabase.storage.from('avatars').remove([oldPath]);
  }
  revalidatePath('/t', 'layout');
  return { ok: true, message: a.avatarSaved };
}

async function removeMyAvatarImpl(): Promise<AccountActionState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const supabase = await createClient();
  const { data: oldPath, error } = await supabase.rpc('set_my_avatar', { p_path: null });
  if (error) return unexpected;
  if (typeof oldPath === 'string' && oldPath) {
    await supabase.storage.from('avatars').remove([oldPath]);
  }
  revalidatePath('/t', 'layout');
  return { ok: true, message: vi.teacher.account.avatarRemoved };
}

export async function uploadMyTeacherAvatar(
  _prev: AccountActionState,
  formData: FormData,
): Promise<AccountActionState> {
  return runSafely('uploadMyTeacherAvatar', unexpected, () => uploadMyAvatarImpl(formData));
}

export async function removeMyTeacherAvatar(): Promise<AccountActionState> {
  return runSafely('removeMyTeacherAvatar', unexpected, () => removeMyAvatarImpl());
}
