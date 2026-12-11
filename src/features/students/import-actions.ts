'use server';

import { revalidatePath } from 'next/cache';

import { getActiveTeacher } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';
import { runSafely } from '@/lib/server/safe-action';
import { createClient } from '@/lib/supabase/server';

import {
  IMPORT_MAX_BYTES,
  classifyImport,
  importCounts,
  mapImportRows,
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
  /** Set after a real import. */
  added?: number;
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

type Loaded =
  { problem: string } | { rows: ImportRow[]; supabase: Awaited<ReturnType<typeof createClient>> };

/** Reads, validates and classifies the file; never writes. */
async function readImport(text: string): Promise<Loaded> {
  if (typeof text !== 'string' || text.length > IMPORT_MAX_BYTES) {
    return { problem: PROBLEM_TEXT.tooLarge };
  }
  if (text.includes('�')) return { problem: PROBLEM_TEXT.badEncoding };
  const mapped = mapImportRows(parseCsv(text));
  if ('problem' in mapped) return { problem: PROBLEM_TEXT[mapped.problem] };

  const supabase = await createClient();
  const { data, error } = await supabase.from('students').select('email').not('email', 'is', null);
  if (error || !Array.isArray(data)) return { problem: vi.common.genericError };
  const existing = new Set(
    data.flatMap((r) => (typeof r.email === 'string' ? [r.email.toLowerCase()] : [])),
  );
  return { rows: classifyImport(mapped.rows, existing), supabase };
}

async function previewImpl(text: string): Promise<ImportResult> {
  if (!(await getActiveTeacher())) return notAllowed;
  const r = await readImport(text);
  if ('problem' in r) return failure(r.problem);
  return { ok: true, message: null, rows: r.rows, counts: importCounts(r.rows) };
}

async function importImpl(text: string): Promise<ImportResult> {
  if (!(await getActiveTeacher())) return notAllowed;
  const r = await readImport(text);
  if ('problem' in r) return failure(r.problem);
  const ok = r.rows.filter((x) => x.status === 'ok');
  if (ok.length === 0) return failure(vi.students.import.none);

  // One statement: all the rows are added or none (a lost e-mail race fails the lot).
  const { error } = await r.supabase.from('students').insert(
    ok.map((x) => ({
      full_name: x.fullName,
      email: x.email,
      phone: x.phone,
      date_of_birth: x.dateOfBirth,
      notes: x.notes,
    })),
  );
  if (error) return error.code === '23505' ? failure(p.taken) : generic;
  revalidatePath('/t/students', 'layout');
  return {
    ok: true,
    message: vi.students.import.done(ok.length),
    rows: r.rows,
    counts: importCounts(r.rows),
    added: ok.length,
  };
}

export async function previewStudentImport(text: string): Promise<ImportResult> {
  return runSafely('previewStudentImport', generic, () => previewImpl(text));
}

export async function importStudents(text: string): Promise<ImportResult> {
  return runSafely('importStudents', generic, () => importImpl(text));
}
