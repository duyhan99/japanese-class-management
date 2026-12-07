/**
 * Pure helpers that turn a failed database call or an unexpected data shape
 * into ONE log line for Cloudflare Workers Logs (ADR-013), so a page that
 * shows an empty list or a 404 has a visible cause (e.g. a migration that was
 * not applied to production).
 *
 * Privacy: never log row values, query strings or PostgREST `details`/`hint`
 * (they can hold names, e-mails, phone numbers). Only the table or function
 * name, the HTTP status, the error code, the server's message and field paths.
 */

export type LogLevel = 'error' | 'warn';
export type LogLine = { level: LogLevel; text: string };

/** Errors the app expects and shows to the user as a message (warn only). */
function isExpectedCode(code: string): boolean {
  return (
    code === 'P0001' || // raise exception in our functions = business rule message
    code.startsWith('23') || // integrity constraint (duplicate, foreign key…)
    code === '42501' // RLS / permission denied
  );
}

/**
 * Describes a failed PostgREST response (`/rest/v1/...`); null for anything
 * else (success, auth or storage calls).
 */
export function describeDbFailure(
  method: string,
  url: string,
  status: number,
  body: unknown,
): LogLine | null {
  if (status < 400) return null;
  let path: string;
  try {
    path = new URL(url).pathname;
  } catch {
    return null;
  }
  if (!path.startsWith('/rest/v1/')) return null;
  const target = path.slice('/rest/v1/'.length); // "students" or "rpc/get_my_sessions"
  const err = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const code = typeof err.code === 'string' ? err.code : '';
  const message = typeof err.message === 'string' ? err.message.slice(0, 300) : '';
  const level: LogLevel = status < 500 && isExpectedCode(code) ? 'warn' : 'error';
  return {
    level,
    text: `[db] ${method.toUpperCase()} ${target} → ${status}${code ? ` ${code}` : ''}${message ? ` — ${message}` : ''}`,
  };
}

type Issue = { path: readonly PropertyKey[]; code: string };

/**
 * Describes rows that did not match the expected schema (paths and issue
 * codes only, never values). Repeated issues on many rows are collapsed:
 * the row index is replaced by `*`.
 */
export function describeShapeFailure(label: string, issues: readonly Issue[]): LogLine {
  const seen = new Set<string>();
  for (const i of issues) {
    const path = i.path
      .map((p, n) => (n === 0 && typeof p === 'number' ? '*' : String(p)))
      .join('.');
    seen.add(`${path || '(root)'} (${i.code})`);
    if (seen.size >= 5) break;
  }
  return {
    level: 'error',
    text: `[query:${label}] unexpected data shape — ${[...seen].join(', ')}`,
  };
}
