import 'server-only';

import type { z } from 'zod';

import { describeDbFailure, describeShapeFailure, type LogLine } from '@/lib/observability';

function emit(line: LogLine) {
  if (line.level === 'error') console.error(line.text);
  else console.warn(line.text);
}

/**
 * `fetch` for the Supabase clients: unchanged, except that a failed PostgREST
 * call (missing column after a skipped migration, RLS denial, function error)
 * leaves one line in the Worker log. Queries keep their quiet fallbacks
 * (empty list, 404) for the user.
 */
export const loggingFetch: typeof fetch = async (input, init) => {
  const response = await fetch(input, init);
  if (!response.ok) {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const method = init?.method ?? (input instanceof Request ? input.method : 'GET');
    let body: unknown = null;
    try {
      body = await response.clone().json();
    } catch {
      // Not JSON: status alone is logged.
    }
    const line = describeDbFailure(method, url, response.status, body);
    if (line) emit(line);
  }
  return response;
};

/**
 * `schema.safeParse(input)` that logs when the database returned data the
 * code does not expect. A null/undefined input (row not found) is not logged.
 */
export function checkParse<S extends z.ZodType>(
  label: string,
  schema: S,
  input: unknown,
): z.ZodSafeParseResult<z.output<S>> {
  const result = schema.safeParse(input) as z.ZodSafeParseResult<z.output<S>>;
  if (!result.success && input != null) {
    emit(describeShapeFailure(label, result.error.issues));
  }
  return result;
}
