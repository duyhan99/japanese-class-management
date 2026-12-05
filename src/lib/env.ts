/**
 * Public (browser-safe) environment. `NEXT_PUBLIC_*` values are inlined into
 * the client bundle at build time, so only publishable values belong here.
 * The secret key is read exclusively in src/lib/supabase/admin.ts.
 */
export function getSupabasePublicEnv(): { url: string; publishableKey: string } {
  // Direct property access is required for Next.js to inline the values.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !publishableKey) {
    throw new Error(
      'Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. Copy .env.example to .env.local.',
    );
  }
  return { url, publishableKey };
}
