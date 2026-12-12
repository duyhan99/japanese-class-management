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

/** RFC 4180 reader: quotes, "" escapes, CRLF/LF, a BOM, `,` `;` or a tab (pasted cells) as the separator. */
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^﻿/, '');
  const firstLine = text.split(/\r?\n/, 1)[0] ?? '';
  const count = (ch: string) => firstLine.split(ch).length - 1;
  // Cells copied from Excel / Google Sheets arrive tab-separated.
  const delimiter =
    count('\t') > 0 && count('\t') >= Math.max(count(';'), count(','))
      ? '\t'
      : count(';') > count(',')
        ? ';'
        : ',';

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

const HEADER_ALIASES: Record<ImportField, readonly string[]> = {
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

export const IMPORT_FIELDS = ['fullName', 'email', 'phone', 'dateOfBirth', 'notes'] as const;
export type ImportField = (typeof IMPORT_FIELDS)[number];
/** What a column of the file holds: a student field, or nothing we import. */
export type ColumnChoice = ImportField | 'skip';

const fieldOfHeader = (header: string): ImportField | null => {
  const key = foldForSearch(header);
  return IMPORT_FIELDS.find((f) => HEADER_ALIASES[f].includes(key)) ?? null;
};

/** True when the first row names at least one known column (so it is a header, not data). */
export function looksLikeHeader(firstRow: readonly string[] | undefined): boolean {
  return (firstRow ?? []).some((h) => fieldOfHeader(h) !== null);
}

/**
 * Guesses what each column holds from its header (the first column that
 * matches a field wins; the rest are skipped). The teacher can change it.
 */
export function detectMapping(header: readonly string[]): ColumnChoice[] {
  const used = new Set<ImportField>();
  return header.map((h) => {
    const f = fieldOfHeader(h);
    if (!f || used.has(f)) return 'skip';
    used.add(f);
    return f;
  });
}

/** The widest row, so a ragged paste still gets a choice for every column. */
export function columnCount(table: readonly (readonly string[])[]): number {
  return table.reduce((n, r) => Math.max(n, r.length), 0);
}

export function mapImportRowsWith(
  table: readonly (readonly string[])[],
  mapping: readonly ColumnChoice[],
  hasHeader: boolean,
): { rows: RawImportRow[] } | { problem: TableProblem } {
  const body = hasHeader ? table.slice(1) : table;
  if (table.length === 0) return { problem: 'empty' };
  const columns = new Map<ImportField, number>();
  mapping.forEach((choice, i) => {
    if (choice !== 'skip' && !columns.has(choice)) columns.set(choice, i);
  });
  if (!columns.has('fullName')) return { problem: 'noNameColumn' };

  const rows: RawImportRow[] = [];
  body.forEach((cells, index) => {
    const get = (f: ImportField) => (cells[columns.get(f) ?? -1] ?? '').trim();
    const row = {
      line: index + (hasHeader ? 2 : 1),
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

/** Header row mapped by name (the template / "Tải CSV" format). */
export function mapImportRows(
  table: readonly (readonly string[])[],
): { rows: RawImportRow[] } | { problem: TableProblem } {
  const [header] = table;
  if (!header) return { problem: 'empty' };
  return mapImportRowsWith(table, detectMapping(header), true);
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
