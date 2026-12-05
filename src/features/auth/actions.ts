'use server';

import { redirect } from 'next/navigation';

import { vi } from '@/lib/i18n/vi';
import { createClient } from '@/lib/supabase/server';

import { safeRedirectPath } from './logic';
import { signInSchema } from './schemas';

export type SignInState = { error: string | null };

export async function signIn(_prev: SignInState, formData: FormData): Promise<SignInState> {
  const parsed = signInSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
    next: formData.get('next'),
  });
  if (!parsed.success) return { error: vi.auth.invalidInput };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });
  // Same message for every failure: do not reveal whether the email exists.
  if (error) return { error: vi.auth.invalidCredentials };

  redirect(safeRedirectPath(parsed.data.next));
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/login');
}
