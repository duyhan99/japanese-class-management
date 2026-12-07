import 'server-only';

import { unstable_rethrow } from 'next/navigation';

/**
 * Runs a server action body and turns an UNEXPECTED exception (missing env,
 * network failure, bug) into the action's normal error result, so the page
 * shows a message instead of Next's "This page couldn't load" (HTTP 500).
 *
 * - Next.js control flow (redirect, notFound…) is re-thrown untouched.
 * - Only the action name and the error message are logged (Cloudflare Workers
 *   Logs, ADR-013). Never pass passwords or keys into error messages.
 */
export async function runSafely<T>(
  action: string,
  fallback: T,
  body: () => Promise<T>,
): Promise<T> {
  try {
    return await body();
  } catch (error) {
    unstable_rethrow(error);
    const reason = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    console.error(`[action:${action}] unexpected failure — ${reason}`);
    return fallback;
  }
}
