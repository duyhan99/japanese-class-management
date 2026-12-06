import 'server-only';

import { redirect } from 'next/navigation';
import { cache } from 'react';
import { z } from 'zod';

import {
  CHANGE_PASSWORD_PATH,
  LOGIN_PATH,
  homePathForRole,
  type UserRole,
} from '@/features/auth/logic';
import { createClient } from '@/lib/supabase/server';

export type CurrentUser = {
  id: string;
  email: string | null;
  role: UserRole;
  displayName: string;
  mustChangePassword: boolean;
  /** Storage object name of the avatar (OD-31), or null. Served by /api/avatars/[profileId]. */
  avatarPath: string | null;
};

const profileRow = z.object({
  role: z.enum(['teacher', 'student']),
  display_name: z.string(),
  must_change_password: z.boolean(),
  avatar_path: z.string().nullable(),
});

type ServerClient = Awaited<ReturnType<typeof createClient>>;

/** Reads the caller's own profile under their session; null when hidden by RLS (inactive) or missing. */
export async function fetchActiveProfile(
  supabase: ServerClient,
  userId: string,
): Promise<z.infer<typeof profileRow> | null> {
  const { data: row, error } = await supabase
    .from('profiles')
    .select('role, display_name, must_change_password, avatar_path')
    .eq('id', userId)
    .maybeSingle();
  if (error || !row) return null;
  const parsed = profileRow.safeParse(row);
  return parsed.success ? parsed.data : null;
}

/**
 * The signed-in, ACTIVE user, or null. Identity comes from the verified JWT
 * (getClaims); role and status come from `profiles` read under the user's own
 * session, so RLS hides the row of an inactive user (AC2.4). Cached per request.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const sub = data?.claims?.sub;
  if (!sub) return null;

  const profile = await fetchActiveProfile(supabase, sub);
  if (!profile) return null;

  return {
    id: sub,
    email: typeof data.claims.email === 'string' ? data.claims.email : null,
    role: profile.role,
    displayName: profile.display_name,
    mustChangePassword: profile.must_change_password,
    avatarPath: profile.avatar_path,
  };
});

/** True when a session exists but no active profile is visible (inactive account). */
export const hasSessionWithoutActiveProfile = cache(async (): Promise<boolean> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) return false;
  return (await getCurrentUser()) === null;
});

/**
 * Guard for role areas (server components / layouts). UX layer only — the
 * database enforces the same rules through RLS (ADR-002).
 */
export async function requireRole(role: UserRole): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(LOGIN_PATH);
  if (user.mustChangePassword) redirect(CHANGE_PASSWORD_PATH);
  if (user.role !== role) redirect(homePathForRole(user.role));
  return user;
}

/**
 * For server actions: the caller if they are an active teacher who has set
 * their own password, else null. Required before any use of the admin client.
 */
export async function getActiveTeacher(): Promise<CurrentUser | null> {
  const user = await getCurrentUser();
  if (!user || user.role !== 'teacher' || user.mustChangePassword) return null;
  return user;
}

/** For server actions: the caller if they are an active student, else null. */
export async function getActiveStudent(): Promise<CurrentUser | null> {
  const user = await getCurrentUser();
  if (!user || user.role !== 'student' || user.mustChangePassword) return null;
  return user;
}
