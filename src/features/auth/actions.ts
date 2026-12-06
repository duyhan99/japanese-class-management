'use server';

import { redirect } from 'next/navigation';

import { fetchActiveProfile, getCurrentUser } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';
import { runSafely } from '@/lib/server/safe-action';
import { createClient } from '@/lib/supabase/server';

import {
  CHANGE_PASSWORD_PATH,
  LOGIN_PATH,
  homePathForRole,
  postSignInPath,
  validateNewPassword,
} from './logic';
import { changePasswordSchema, signInSchema } from './schemas';

export type FormState = { error: string | null };

const unexpected: FormState = { error: vi.common.genericError };

export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('signIn', unexpected, () => signInImpl(formData));
}

async function signInImpl(formData: FormData): Promise<FormState> {
  const parsed = signInSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
    next: formData.get('next'),
  });
  if (!parsed.success) return { error: vi.auth.invalidInput };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });
  // Same message for every credential failure: do not reveal whether the email exists.
  if (error || !data.user) {
    return {
      error: error?.code === 'user_banned' ? vi.auth.accountInactive : vi.auth.invalidCredentials,
    };
  }

  // Same client: it now holds the new session, so RLS sees the user.
  const profile = await fetchActiveProfile(supabase, data.user.id);
  if (!profile) {
    await supabase.auth.signOut();
    return { error: vi.auth.accountInactive };
  }
  if (profile.must_change_password) redirect(CHANGE_PASSWORD_PATH);
  redirect(postSignInPath(parsed.data.next, profile.role));
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect(LOGIN_PATH);
}

const passwordProblemMessage = {
  tooShort: vi.changePassword.tooShort,
  tooLong: vi.changePassword.tooLong,
  mismatch: vi.changePassword.mismatch,
} as const;

/** OD-14: forced change after a temporary password, and any later voluntary change. */
export async function changePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('changePassword', unexpected, () => changePasswordImpl(formData));
}

async function changePasswordImpl(formData: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect(LOGIN_PATH);

  const parsed = changePasswordSchema.safeParse({
    password: formData.get('password') ?? '',
    confirm: formData.get('confirm') ?? '',
  });
  if (!parsed.success) return { error: vi.changePassword.tooLong };

  const problem = validateNewPassword(parsed.data.password, parsed.data.confirm);
  if (problem) return { error: passwordProblemMessage[problem] };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.code === 'same_password') return { error: vi.changePassword.samePassword };
    if (error.code === 'weak_password') return { error: vi.changePassword.weakPassword };
    if (error.code === 'reauthentication_needed')
      return { error: vi.changePassword.reauthRequired };
    return { error: vi.common.genericError };
  }

  const { error: rpcError } = await supabase.rpc('mark_password_changed');
  if (rpcError) return { error: vi.common.genericError };

  redirect(homePathForRole(user.role));
}
