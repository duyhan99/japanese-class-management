'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { getActiveTeacher } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';
import { runSafely } from '@/lib/server/safe-action';
import { createClient } from '@/lib/supabase/server';

import {
  IMPORT_FIELDS,
  IMPORT_MAX_BYTES,
  classifyImport,
  importCounts,
  mapImportRowsWith,
  parseCsv,
  type ImportRow,
  type TableProblem,
} from './import';

const p = vi.students.import.problems;

export type ImportResult = {
  ok: boolean;
  message: string | null;
  rows?: ImportRow[];
  counts?: ReturnType<typeof importCounts>;
  /** The chosen class: its name and the seats left (null = no limit). */
  target?: { name: string; seatsLeft: number | null };
  /** Set after a real import. */
  added?: number;
  /** Of those, how many were placed in the chosen class. */
  enrolled?: number;
};

const failure = (message: string): ImportResult => ({ ok: false, message });
const generic = failure(vi.common.genericError);
const notAllowed = failure(vi.accounts.actions.notAllowed);

const PROBLEM_TEXT: Record<TableProblem, string> = {
  empty: p.empty,
  noNameColumn: p.noNameColumn,
  tooMany: p.tooMany,
  tooLarge: p.tooLarge,
  badEncoding: p.badEncoding,
};

/** What the wizard sends: the text, what each column holds, and where the students go. */
const inputSchema = z.object({
  text: z.string(),
  mapping: z.array(z.enum([...IMPORT_FIELDS, 'skip'])).max(40),
  hasHeader: z.boolean(),
  classId: z.uuid().nullable(),
});
export type ImportInput = z.input<typeof inputSchema>;

type Supabase = Awaited<ReturnType<typeof createClient>>;
type Loaded =
  | { problem: string }
  | {
      rows: ImportRow[];
      supabase: Supabase;
      classId: string | null;
      target: { name: string; seatsLeft: number | null } | null;
    };

/** Reads, validates and classifies the data; never writes. */
async function readImport(raw: ImportInput): Promise<Loaded> {
  const input = inputSchema.safeParse(raw);
  if (!input.success) return { problem: vi.common.genericError };
  const { text, mapping, hasHeader, classId } = input.data;
  if (text.length > IMPORT_MAX_BYTES) return { problem: PROBLEM_TEXT.tooLarge };
  if (text.includes('�')) return { problem: PROBLEM_TEXT.badEncoding };
  const mapped = mapImportRowsWith(parseCsv(text), mapping, hasHeader);
  if ('problem' in mapped) return { problem: PROBLEM_TEXT[mapped.problem] };

  const supabase = await createClient();
  const [students, cls, seats] = await Promise.all([
    supabase.from('students').select('email').not('email', 'is', null),
    classId
      ? supabase.from('classes').select('name, status, capacity').eq('id', classId).maybeSingle()
      : Promise.resolve(null),
    classId
      ? supabase
          .from('enrollments')
          .select('id', { count: 'exact', head: true })
          .eq('class_id', classId)
          .eq('status', 'active')
      : Promise.resolve(null),
  ]);
  if (students.error || !Array.isArray(students.data)) return { problem: vi.common.genericError };
  const existing = new Set(
    students.data.flatMap((r) => (typeof r.email === 'string' ? [r.email.toLowerCase()] : [])),
  );

  let target: { name: string; seatsLeft: number | null } | null = null;
  if (classId) {
    const c = cls?.data as { name: string; status: string; capacity: number | null } | null;
    // Same rule as direct enrollment (OD-22): only a class that is open or running.
    if (!c || !['open', 'in_progress'].includes(c.status)) return { problem: p.classClosed };
    target = {
      name: c.name,
      seatsLeft: c.capacity === null ? null : Math.max(0, c.capacity - (seats?.count ?? 0)),
    };
  }
  return {
    rows: classifyImport(mapped.rows, existing),
    supabase,
    classId,
    target,
  };
}

async function previewImpl(raw: ImportInput): Promise<ImportResult> {
  if (!(await getActiveTeacher())) return notAllowed;
  const r = await readImport(raw);
  if ('problem' in r) return failure(r.problem);
  return {
    ok: true,
    message: null,
    rows: r.rows,
    counts: importCounts(r.rows),
    target: r.target ?? undefined,
  };
}

/** Places new students in the class, a few at a time (each is a checked, atomic RPC). */
async function enrollAll(supabase: Supabase, classId: string, studentIds: readonly string[]) {
  let enrolled = 0;
  for (let i = 0; i < studentIds.length; i += 8) {
    const results = await Promise.all(
      studentIds.slice(i, i + 8).map((id) =>
        supabase.rpc('teacher_enroll_student', {
          p_class_id: classId,
          p_student_id: id,
          p_allow_over_capacity: false,
        }),
      ),
    );
    enrolled += results.filter((x) => !x.error).length;
  }
  return enrolled;
}

async function importImpl(raw: ImportInput): Promise<ImportResult> {
  if (!(await getActiveTeacher())) return notAllowed;
  const r = await readImport(raw);
  if ('problem' in r) return failure(r.problem);
  const ok = r.rows.filter((x) => x.status === 'ok');
  if (ok.length === 0) return failure(vi.students.import.none);
  // Never go over the class's capacity (OD-07): the whole import waits until there is room.
  if (r.target && r.target.seatsLeft !== null && ok.length > r.target.seatsLeft)
    return failure(p.notEnoughSeats(r.target.name, r.target.seatsLeft, ok.length));

  // One statement: all the rows are added or none (a lost e-mail race fails the lot).
  const ids = ok.map(() => crypto.randomUUID());
  const { error } = await r.supabase.from('students').insert(
    ok.map((x, i) => ({
      id: ids[i],
      full_name: x.fullName,
      email: x.email,
      phone: x.phone,
      date_of_birth: x.dateOfBirth,
      notes: x.notes,
    })),
  );
  if (error) return error.code === '23505' ? failure(p.taken) : generic;

  const enrolled = r.classId ? await enrollAll(r.supabase, r.classId, ids) : undefined;
  revalidatePath('/t/students', 'layout');
  revalidatePath('/t/classes', 'layout');
  return {
    ok: true,
    message: r.target
      ? vi.students.import.doneInClass(ok.length, enrolled ?? 0, r.target.name)
      : vi.students.import.done(ok.length),
    rows: r.rows,
    counts: importCounts(r.rows),
    target: r.target ?? undefined,
    added: ok.length,
    enrolled,
  };
}

export async function previewStudentImport(input: ImportInput): Promise<ImportResult> {
  return runSafely('previewStudentImport', generic, () => previewImpl(input));
}

export async function importStudents(input: ImportInput): Promise<ImportResult> {
  return runSafely('importStudents', generic, () => importImpl(input));
}
