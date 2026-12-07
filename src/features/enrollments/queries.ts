import 'server-only';

import { z } from 'zod';

import { CLASS_STATUSES, type ClassStatus } from '@/features/classes/logic';
import { checkParse } from '@/lib/server/observe';
import { createClient } from '@/lib/supabase/server';

import {
  ENROLLMENT_SOURCES,
  ENROLLMENT_STATUSES,
  sortRoster,
  type EnrollmentSource,
  type EnrollmentStatus,
} from './logic';

const studentJoin = z.object({ id: z.uuid(), full_name: z.string(), phone: z.string().nullable() });
const classJoin = z.object({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  capacity: z.number().int().nullable(),
  status: z.enum(CLASS_STATUSES),
});

const enrollmentRow = z.object({
  id: z.uuid(),
  status: z.enum(ENROLLMENT_STATUSES),
  source: z.enum(ENROLLMENT_SOURCES),
  start_date: z.string(),
  end_date: z.string().nullable(),
  withdraw_reason: z.string().nullable(),
  student: studentJoin,
});

export type RosterRow = {
  id: string;
  studentId: string;
  fullName: string;
  phone: string | null;
  status: EnrollmentStatus;
  source: EnrollmentSource;
  startDate: string;
  endDate: string | null;
  withdrawReason: string | null;
};

const requestRow = z.object({
  id: z.uuid(),
  created_at: z.string(),
  note: z.string().nullable(),
  student: studentJoin,
  class: classJoin,
});

export type PendingRequest = {
  id: string;
  createdAt: string;
  note: string | null;
  studentId: string;
  fullName: string;
  phone: string | null;
  classId: string;
  classCode: string;
  className: string;
  capacity: number | null;
  classStatus: ClassStatus;
};

const toRequest = (r: z.infer<typeof requestRow>): PendingRequest => ({
  id: r.id,
  createdAt: r.created_at,
  note: r.note,
  studentId: r.student.id,
  fullName: r.student.full_name,
  phone: r.student.phone,
  classId: r.class.id,
  classCode: r.class.code,
  className: r.class.name,
  capacity: r.class.capacity,
  classStatus: r.class.status,
});

const REQUEST_COLUMNS =
  'id, created_at, note, student:students(id, full_name, phone), class:classes(id, code, name, capacity, status)';

/** Everyone in a class (teacher, RLS), split into active and history, plus pending requests. */
export async function getClassRoster(classId: string): Promise<{
  active: RosterRow[];
  history: RosterRow[];
  pending: PendingRequest[];
}> {
  const supabase = await createClient();
  const [enr, req] = await Promise.all([
    supabase
      .from('enrollments')
      .select(
        'id, status, source, start_date, end_date, withdraw_reason, student:students(id, full_name, phone)',
      )
      .eq('class_id', classId),
    supabase
      .from('enrollment_requests')
      .select(REQUEST_COLUMNS)
      .eq('class_id', classId)
      .eq('status', 'pending')
      .order('created_at', { ascending: true }),
  ]);
  const rows = checkParse('getClassRoster', z.array(enrollmentRow), enr.data ?? []);
  const reqs = checkParse('getClassRoster', z.array(requestRow), req.data ?? []);
  const roster: RosterRow[] = rows.success
    ? rows.data.map((r) => ({
        id: r.id,
        studentId: r.student.id,
        fullName: r.student.full_name,
        phone: r.student.phone,
        status: r.status,
        source: r.source,
        startDate: r.start_date,
        endDate: r.end_date,
        withdrawReason: r.withdraw_reason,
      }))
    : [];
  return { ...sortRoster(roster), pending: reqs.success ? reqs.data.map(toRequest) : [] };
}

/** Active student records not already active in the class (logins not needed, OD-25). */
/** Active students; the caller removes those already in the class (no second round trip). */
export async function enrollableStudents(): Promise<{ id: string; fullName: string }[]> {
  const supabase = await createClient();
  const { data } = await supabase.from('students').select('id, full_name').eq('status', 'active');
  const rows = checkParse(
    'enrollableStudents',
    z.array(z.object({ id: z.uuid(), full_name: z.string() })),
    data ?? [],
  );
  if (!rows.success) return [];
  return rows.data
    .map((s) => ({ id: s.id, fullName: s.full_name }))
    .sort((a, b) => a.fullName.localeCompare(b.fullName, 'vi'));
}

/** Pending requests across all classes, oldest first (teacher's requests page). */
export async function listPendingRequests(): Promise<PendingRequest[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from('enrollment_requests')
    .select(REQUEST_COLUMNS)
    .eq('status', 'pending')
    .order('created_at', { ascending: true });
  const rows = checkParse('listPendingRequests', z.array(requestRow), data ?? []);
  return rows.success ? rows.data.map(toRequest) : [];
}

export async function countPendingRequests(): Promise<number> {
  const supabase = await createClient();
  const { count } = await supabase
    .from('enrollment_requests')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'pending');
  return count ?? 0;
}

/** Active students per class id (< 50 students: one small query, counted in memory). */
export async function activeCounts(classIds?: readonly string[]): Promise<Map<string, number>> {
  const supabase = await createClient();
  let q = supabase.from('enrollments').select('class_id').eq('status', 'active');
  if (classIds) q = q.in('class_id', [...classIds]);
  const { data } = await q;
  const rows = checkParse('activeCounts', z.array(z.object({ class_id: z.uuid() })), data ?? []);
  const out = new Map<string, number>();
  if (rows.success) for (const r of rows.data) out.set(r.class_id, (out.get(r.class_id) ?? 0) + 1);
  return out;
}

/** Dashboard: distinct students and classes with at least one active enrollment. */
export async function activeEnrollmentStats(): Promise<{ students: number; classes: number }> {
  const supabase = await createClient();
  const { data } = await supabase
    .from('enrollments')
    .select('student_id, class_id')
    .eq('status', 'active');
  const rows = checkParse(
    'activeEnrollmentStats',
    z.array(z.object({ student_id: z.uuid(), class_id: z.uuid() })),
    data ?? [],
  );
  if (!rows.success) return { students: 0, classes: 0 };
  return {
    students: new Set(rows.data.map((r) => r.student_id)).size,
    classes: new Set(rows.data.map((r) => r.class_id)).size,
  };
}

export type StudentClassRow = {
  id: string;
  status: EnrollmentStatus;
  startDate: string;
  endDate: string | null;
  classId: string;
  classCode: string;
  className: string;
};

/** A student's enrollments, active first then newest (teacher's student page). */
export async function studentClasses(studentId: string): Promise<StudentClassRow[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from('enrollments')
    .select('id, status, start_date, end_date, class:classes(id, code, name, capacity, status)')
    .eq('student_id', studentId)
    .order('start_date', { ascending: false });
  const rows = checkParse(
    'studentClasses',
    z.array(
      z.object({
        id: z.uuid(),
        status: z.enum(ENROLLMENT_STATUSES),
        start_date: z.string(),
        end_date: z.string().nullable(),
        class: classJoin,
      }),
    ),
    data ?? [],
  );
  if (!rows.success) return [];
  return rows.data
    .map((r) => ({
      id: r.id,
      status: r.status,
      startDate: r.start_date,
      endDate: r.end_date,
      classId: r.class.id,
      classCode: r.class.code,
      className: r.class.name,
    }))
    .sort((a, b) => Number(b.status === 'active') - Number(a.status === 'active'));
}
