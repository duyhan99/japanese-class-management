/**
 * Student import from a CSV file (11-Dec-2026). Pure: reads a CSV (the same
 * columns as the students export, "Ghi chú" optional), maps the columns by
 * header name, validates every row with the student form schema and says which
 * rows would be added, skipped (already there) or rejected. No I/O: the server
 * action reads existing e-mails and inserts.
 */
import { studentFormSchema } from './schemas';
import { foldForSearch } from './logic';

export const IMPORT_MAX_ROWS = 200;
export const IMPORT_MAX_BYTES = 200_000;

/** RFC 4180 reader: quotes, "" escapes, CRLF/LF, a BOM, `,` or `;` as the separator. */
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^﻿/, '');
  const firstLine = text.split(/\r?\n/, 1)[0] ?? '';
  const delimiter =
    (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ';' : ',';

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"' && cell === '') {
      quoted = true;
    } else if (ch === delimiter) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

type Field = 'fullName' | 'email' | 'phone' | 'dateOfBirth' | 'notes';

const HEADER_ALIASES: Record<Field, readonly string[]> = {
  fullName: ['ho ten', 'ho va ten', 'ten', 'ten hoc vien', 'hoc vien', 'name', 'full name'],
  email: ['e-mail', 'email', 'thu dien tu'],
  phone: ['so dien thoai', 'dien thoai', 'sdt', 'phone'],
  dateOfBirth: ['ngay sinh', 'sinh nhat', 'dob', 'date of birth'],
  notes: ['ghi chu', 'notes', 'note'],
};

export type RawImportRow = {
  /** Line in the file, counting the header as line 1. */
  line: number;
  fullName: string;
  email: string;
  phone: string;
  dateOfBirth: string;
  notes: string;
};

export type TableProblem = 'empty' | 'noNameColumn' | 'tooMany' | 'tooLarge' | 'badEncoding';

/** dd/MM/yyyy (or d.M.yyyy, d-M-yyyy) → yyyy-MM-dd; anything else is returned unchanged. */
export function toIsoDate(input: string): string {
  const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(input.trim());
  return m ? `${m[3]}-${m[2]!.padStart(2, '0')}-${m[1]!.padStart(2, '0')}` : input.trim();
}

export function mapImportRows(
  table: readonly (readonly string[])[],
): { rows: RawImportRow[] } | { problem: TableProblem } {
  const [header, ...body] = table;
  if (!header) return { problem: 'empty' };
  const columns = new Map<Field, number>();
  header.forEach((h, i) => {
    const key = foldForSearch(h);
    for (const field of Object.keys(HEADER_ALIASES) as Field[]) {
      if (!columns.has(field) && HEADER_ALIASES[field].includes(key)) columns.set(field, i);
    }
  });
  if (!columns.has('fullName')) return { problem: 'noNameColumn' };

  const rows: RawImportRow[] = [];
  body.forEach((cells, index) => {
    const get = (f: Field) => (cells[columns.get(f) ?? -1] ?? '').trim();
    const row = {
      line: index + 2,
      fullName: get('fullName'),
      email: get('email'),
      phone: get('phone'),
      dateOfBirth: toIsoDate(get('dateOfBirth')),
      notes: get('notes'),
    };
    if (row.fullName || row.email || row.phone || row.dateOfBirth || row.notes) rows.push(row);
  });
  if (rows.length === 0) return { problem: 'empty' };
  if (rows.length > IMPORT_MAX_ROWS) return { problem: 'tooMany' };
  return { rows };
}

export type ImportStatus = 'ok' | 'exists' | 'duplicate' | 'error';

export type ImportRow = {
  line: number;
  status: ImportStatus;
  /** First problem, for 'error' rows (already Vietnamese, from the form schema). */
  reason: string | null;
  fullName: string;
  email: string | null;
  phone: string | null;
  dateOfBirth: string | null;
  notes: string | null;
};

/**
 * Validates every row like the "Thêm học viên" form, then marks e-mails that are
 * already stored (`existingEmails`, lower case) or repeated earlier in the file.
 */
export function classifyImport(
  rows: readonly RawImportRow[],
  existingEmails: ReadonlySet<string>,
): ImportRow[] {
  const seen = new Set<string>();
  return rows.map((r) => {
    const base = { line: r.line, fullName: r.fullName };
    const parsed = studentFormSchema.safeParse({
      fullName: r.fullName,
      email: r.email,
      phone: r.phone,
      dateOfBirth: r.dateOfBirth,
      notes: r.notes,
    });
    if (!parsed.success) {
      return {
        ...base,
        status: 'error' as const,
        reason: parsed.error.issues[0]?.message ?? null,
        email: r.email || null,
        phone: r.phone || null,
        dateOfBirth: r.dateOfBirth || null,
        notes: r.notes || null,
      };
    }
    const v = parsed.data;
    const common = {
      ...base,
      fullName: v.fullName,
      email: v.email,
      phone: v.phone,
      dateOfBirth: v.dateOfBirth,
      notes: v.notes,
      reason: null,
    };
    if (v.email) {
      if (existingEmails.has(v.email)) return { ...common, status: 'exists' as const };
      if (seen.has(v.email)) return { ...common, status: 'duplicate' as const };
      seen.add(v.email);
    }
    return { ...common, status: 'ok' as const };
  });
}

export function importCounts(rows: readonly ImportRow[]) {
  const n = (s: ImportStatus) => rows.filter((r) => r.status === s).length;
  return { ok: n('ok'), exists: n('exists'), duplicate: n('duplicate'), error: n('error') };
}
