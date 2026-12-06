import 'server-only';

import { createAdminClient } from '@/lib/supabase/admin';
import type { createClient } from '@/lib/supabase/server';

import { BAN_FOREVER, generateTempPassword } from './logic';

type ServerClient = Awaited<ReturnType<typeof createClient>>;

const randomBytes = (n: number) => crypto.getRandomValues(new Uint8Array(n));

export type ProvisionResult =
  { ok: true; tempPassword: string } | { ok: false; reason: 'emailTaken' | 'failed' };

/**
 * Creates a login for an existing student record (OD-14, ADR-012) and links it.
 * NOT a server action: callers must have verified an active teacher
 * (getActiveTeacher) and pass the TEACHER's session client, so the link to the
 * student record still goes through RLS.
 */
export async function provisionStudentLogin(
  teacherSession: ServerClient,
  input: { studentId: string; email: string; fullName: string },
): Promise<ProvisionResult> {
  const tempPassword = generateTempPassword(randomBytes);
  const admin = createAdminClient();
  const { data: created, error } = await admin.auth.admin.createUser({
    email: input.email,
    password: tempPassword,
    email_confirm: true,
    user_metadata: { display_name: input.fullName },
  });
  if (error || !created.user) {
    return { ok: false, reason: error?.code === 'email_exists' ? 'emailTaken' : 'failed' };
  }

  // Link (the auth trigger made the profile: role student, must_change_password).
  const { data: linked, error: linkError } = await teacherSession
    .from('students')
    .update({ profile_id: created.user.id, email: input.email })
    .eq('id', input.studentId)
    .is('profile_id', null)
    .select('id');
  if (linkError || !linked || linked.length !== 1) {
    // Profiles cannot be deleted (history): lock the orphan login instead.
    await admin.auth.admin.updateUserById(created.user.id, { ban_duration: BAN_FOREVER });
    await teacherSession.from('profiles').update({ status: 'inactive' }).eq('id', created.user.id);
    return {
      ok: false,
      reason: linkError?.code === '23505' ? 'emailTaken' : 'failed',
    };
  }
  return { ok: true, tempPassword };
}
