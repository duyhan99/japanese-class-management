import 'server-only';

import { z } from 'zod';

import { accountStatusView, type AccountStatusView } from '@/features/accounts/logic';
import { checkParse } from '@/lib/server/observe';
import { createClient } from '@/lib/supabase/server';

import { matchesStudentQuery } from './logic';

const profileJoin = z
  .object({
    status: z.enum(['active', 'inactive']),
    must_change_password: z.boolean(),
    avatar_path: z.string().nullable(),
  })
  .nullable();

const listRow = z.object({
  id: z.uuid(),
  full_name: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  status: z.enum(['active', 'inactive']),
  profile_id: z.uuid().nullable(),
  anonymized_at: z.string().nullable(),
  profile: profileJoin,
});

export type StudentListItem = {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  profileId: string | null;
  avatarPath: string | null;
  status: AccountStatusView;
};

const toStatus = (r: z.infer<typeof listRow>) =>
  accountStatusView({
    hasAccount: r.profile_id !== null,
    profileStatus: r.profile?.status ?? null,
    mustChangePassword: r.profile?.must_change_password ?? null,
    recordStatus: r.status,
    erased: r.anonymized_at !== null,
  });

/**
 * Teacher's student list (RLS: teacher only). One query; the search runs in
 * memory (< 50 students) so it can ignore Vietnamese diacritics.
 */
export async function listStudents(query = ''): Promise<{
  total: number;
  items: StudentListItem[];
}> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('students')
    .select(
      'id, full_name, email, phone, status, profile_id, anonymized_at, profile:profiles!students_profile_id_fkey(status, must_change_password, avatar_path)',
    )
    .order('full_name', { ascending: true });
  if (error || !data) return { total: 0, items: [] };
  const rows = checkParse('listStudents', z.array(listRow), data);
  if (!rows.success) return { total: 0, items: [] };

  const all = rows.data.map((r) => ({
    id: r.id,
    fullName: r.full_name,
    email: r.email,
    phone: r.phone,
    profileId: r.profile_id,
    avatarPath: r.profile?.avatar_path ?? null,
    status: toStatus(r),
  }));
  // Locale-aware order for Vietnamese names (the DB orders by code point).
  all.sort((a, b) => a.fullName.localeCompare(b.fullName, 'vi'));
  return { total: all.length, items: all.filter((s) => matchesStudentQuery(s, query)) };
}

const detailRow = listRow.extend({
  date_of_birth: z.string().nullable(),
  notes: z.string().nullable(),
});

export type StudentDetail = StudentListItem & {
  dateOfBirth: string | null;
  notes: string | null;
  recordActive: boolean;
  /** Instant the personal data was erased (OD-19), or null. */
  erasedAt: string | null;
};

/** One student for the teacher (includes notes). Null when not found / not allowed. */
export async function getStudent(id: string): Promise<StudentDetail | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from('students')
    .select(
      'id, full_name, email, phone, status, profile_id, anonymized_at, date_of_birth, notes, profile:profiles!students_profile_id_fkey(status, must_change_password, avatar_path)',
    )
    .eq('id', id)
    .maybeSingle();
  const r = checkParse('getStudent', detailRow, data);
  if (!r.success) return null;
  return {
    id: r.data.id,
    fullName: r.data.full_name,
    email: r.data.email,
    phone: r.data.phone,
    profileId: r.data.profile_id,
    avatarPath: r.data.profile?.avatar_path ?? null,
    status: toStatus(r.data),
    dateOfBirth: r.data.date_of_birth,
    notes: r.data.notes,
    recordActive: r.data.status === 'active',
    erasedAt: r.data.anonymized_at,
  };
}

const myRow = z.object({
  id: z.uuid(),
  full_name: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  date_of_birth: z.string().nullable(),
});

export type MyStudentProfile = {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  dateOfBirth: string | null;
};

/** The signed-in student's own record, without teacher notes (AC3.4). */
export async function getMyStudentProfile(): Promise<MyStudentProfile | null> {
  const supabase = await createClient();
  const { data } = await supabase.rpc('get_my_student_profile').maybeSingle();
  const r = checkParse('getMyStudentProfile', myRow, data);
  if (!r.success) return null;
  return {
    id: r.data.id,
    fullName: r.data.full_name,
    email: r.data.email,
    phone: r.data.phone,
    dateOfBirth: r.data.date_of_birth,
  };
}
