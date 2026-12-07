import 'server-only';

import { z } from 'zod';

import { accountStatusView } from '@/features/accounts/logic';
import { tuitionStatus } from '@/features/tuition/logic';
import { listMonth } from '@/features/tuition/queries';
import { checkParse } from '@/lib/server/observe';
import { createClient } from '@/lib/supabase/server';

import type { ClassExport, StudentExport, TuitionExport } from './logic';

/** Teacher only (RLS); one query per export. */

const studentRow = z.object({
  full_name: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  date_of_birth: z.string().nullable(),
  status: z.enum(['active', 'inactive']),
  profile_id: z.uuid().nullable(),
  anonymized_at: z.string().nullable(),
  profile: z
    .object({ status: z.enum(['active', 'inactive']), must_change_password: z.boolean() })
    .nullable(),
  enrollments: z.array(z.object({ status: z.string(), class: z.object({ code: z.string() }) })),
});

export async function exportStudents(): Promise<StudentExport[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('students')
    .select(
      'full_name, email, phone, date_of_birth, status, profile_id, anonymized_at, profile:profiles!students_profile_id_fkey(status, must_change_password), enrollments(status, class:classes(code))',
    );
  if (error) return null;
  const rows = checkParse('exportStudents', z.array(studentRow), data);
  if (!rows.success) return null;
  return rows.data.map((r) => ({
    fullName: r.full_name,
    email: r.email,
    phone: r.phone,
    dateOfBirth: r.date_of_birth,
    status: accountStatusView({
      hasAccount: r.profile_id !== null,
      profileStatus: r.profile?.status ?? null,
      mustChangePassword: r.profile?.must_change_password ?? null,
      recordStatus: r.status,
      erased: r.anonymized_at !== null,
    }),
    activeClassCodes: r.enrollments.filter((e) => e.status === 'active').map((e) => e.class.code),
  }));
}

const classRow = z.object({
  code: z.string(),
  name: z.string(),
  status: z.enum(['draft', 'open', 'in_progress', 'closed', 'archived']),
  enrollments: z.array(
    z.object({
      status: z.enum(['active', 'withdrawn', 'completed']),
      start_date: z.string(),
      end_date: z.string().nullable(),
      student: z.object({ full_name: z.string() }),
    }),
  ),
});

export async function exportClasses(): Promise<ClassExport[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('classes')
    .select(
      'code, name, status, enrollments(status, start_date, end_date, student:students(full_name))',
    );
  if (error) return null;
  const rows = checkParse('exportClasses', z.array(classRow), data);
  if (!rows.success) return null;
  return rows.data.map((c) => ({
    code: c.code,
    name: c.name,
    status: c.status,
    enrollments: c.enrollments.map((e) => ({
      studentName: e.student.full_name,
      status: e.status,
      startDate: e.start_date,
      endDate: e.end_date,
    })),
  }));
}

/** `month` is `yyyy-MM`; statuses are computed for `today` like the tuition page. */
export async function exportTuition(month: string, today: string): Promise<TuitionExport[]> {
  const items = await listMonth(month);
  return items.map((t) => ({
    billingMonth: t.billingMonth,
    studentName: t.studentName,
    classCode: t.classCode,
    className: t.className,
    amountDue: t.amountDue,
    dueDate: t.dueDate,
    status: tuitionStatus(t, today),
    payment: t.payment
      ? { paidOn: t.payment.paidOn, method: t.payment.method, reference: t.payment.reference }
      : null,
    note: t.isWaived ? t.waivedReason : t.calcNote,
  }));
}
