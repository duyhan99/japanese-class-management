import 'server-only';

import { z } from 'zod';

import { checkParse } from '@/lib/server/observe';
import { createClient } from '@/lib/supabase/server';

import { accountStatusView, type AccountStatusView } from './logic';

const row = z.object({
  id: z.uuid(),
  full_name: z.string(),
  email: z.string().nullable(),
  profile_id: z.uuid().nullable(),
  profile: z
    .object({
      status: z.enum(['active', 'inactive']),
      must_change_password: z.boolean(),
    })
    .nullable(),
});

export type StudentAccountRow = {
  studentId: string;
  profileId: string | null;
  fullName: string;
  email: string | null;
  status: AccountStatusView;
};

/** Teacher's list. Runs under the teacher's session: RLS returns nothing to anyone else. */
export async function listStudentAccounts(): Promise<StudentAccountRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('students')
    .select(
      'id, full_name, email, profile_id, profile:profiles!students_profile_id_fkey(status, must_change_password)',
    )
    .order('full_name', { ascending: true });
  if (error || !data) return [];

  const rows = checkParse('listStudentAccounts', z.array(row), data);
  if (!rows.success) return [];

  return rows.data.map((r) => ({
    studentId: r.id,
    profileId: r.profile_id,
    fullName: r.full_name,
    email: r.email,
    status: accountStatusView({
      hasAccount: r.profile_id !== null,
      profileStatus: r.profile?.status ?? null,
      mustChangePassword: r.profile?.must_change_password ?? null,
    }),
  }));
}
