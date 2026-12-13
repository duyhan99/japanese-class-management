import { classRows, studentRows, tuitionRows } from '@/features/exports/logic';
import { exportClasses, exportStudents, exportTuition } from '@/features/exports/queries';
import { isMonth } from '@/features/tuition/logic';
import { getActiveTeacher } from '@/lib/auth/session';
import { csvFileName, toCsv, type CsvCell } from '@/lib/csv';
import { vi } from '@/lib/i18n/vi';
import { currentBillingMonth, todayLocalDate } from '@/lib/time';

/**
 * Teacher CSV exports (OD-29): /api/exports/students, /api/exports/classes,
 * /api/exports/tuition?month=yyyy-MM. Active teacher only (anyone else: 404);
 * data is read under the teacher's session, so RLS still applies.
 */
export async function GET(req: Request, ctx: { params: Promise<{ kind: string }> }) {
  try {
    if (!(await getActiveTeacher())) return status(404);
    const { kind } = await ctx.params;
    const today = todayLocalDate();
    const x = vi.exports;

    let headers: readonly string[];
    let rows: CsvCell[][] | null;
    let base: string;
    if (kind === 'student-template') {
      // Template for "Nhập học viên từ file": headers + one sample row.
      const t = vi.students.import;
      return new Response(toCsv(t.templateHeaders, [t.templateSample]), {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="${csvFileName(t.templateFile, today)}"`,
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    }
    if (kind === 'students') {
      const data = await exportStudents();
      headers = x.students.headers;
      rows = data && studentRows(data);
      base = x.files.students;
    } else if (kind === 'classes') {
      const data = await exportClasses();
      headers = x.classes.headers;
      rows = data && classRows(data);
      base = x.files.classes;
    } else if (kind === 'tuition') {
      const asked = new URL(req.url).searchParams.get('month');
      const month = asked && isMonth(asked) ? asked : currentBillingMonth();
      headers = x.tuition.headers;
      rows = tuitionRows(await exportTuition(month, today));
      base = `${x.files.tuition}-${month}`;
    } else {
      return status(404);
    }
    if (!rows) return status(500);

    return new Response(toCsv(headers, rows), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${csvFileName(base, today)}"`,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    // Name and message only (never row data), like runSafely.
    const reason = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    console.error(`[route:exports] unexpected failure — ${reason}`);
    return status(500);
  }
}

function status(code: number) {
  return new Response(null, { status: code, headers: { 'Cache-Control': 'no-store' } });
}
