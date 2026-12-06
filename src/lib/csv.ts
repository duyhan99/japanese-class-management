/**
 * CSV for the Teacher's exports (OD-29). RFC 4180 quoting, CRLF line ends and a
 * UTF-8 BOM so Excel opens Vietnamese text correctly. Text cells that a
 * spreadsheet would run as a formula (=, +, -, @, tab, CR) get a leading
 * apostrophe (CSV injection); numbers are written as plain numbers.
 */
export type CsvCell = string | number | bigint | null | undefined;

const BOM = '﻿';
const FORMULA_START = /^[=+\-@\t\r]/;

export function csvCell(value: CsvCell): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number' || typeof value === 'bigint') return String(value);
  const text = FORMULA_START.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(headers: readonly string[], rows: readonly (readonly CsvCell[])[]): string {
  const lines = [headers, ...rows].map((r) => r.map(csvCell).join(','));
  return `${BOM}${lines.join('\r\n')}\r\n`;
}

/** `ten-file-2026-12-06.csv`: ASCII only, safe in a Content-Disposition header. */
export function csvFileName(base: string, localDate: string): string {
  const safe = base
    .replace(/[^a-z0-9-]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
  return `${safe || 'export'}-${localDate}.csv`;
}
