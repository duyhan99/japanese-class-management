/**
 * Content-Security-Policy with a per-request nonce (SEC-09). Next.js reads the
 * nonce from the request's CSP header and puts it on its own inline scripts;
 * 'strict-dynamic' lets those scripts load the app's chunks. No third-party
 * origins, with one exception: `connect-src` allows the Supabase origin so the
 * teacher's browser can upload a material straight to Storage with a one-time
 * signed URL (OD-40). Everything else still goes through server actions and
 * route handlers. Downloads are top-level navigations, not fetches.
 */
export function buildCsp(
  nonce: string,
  { dev = false, supabaseOrigin }: { dev?: boolean; supabaseOrigin?: string } = {},
): string {
  const supabase = originOf(supabaseOrigin);
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`,
    `style-src 'self' 'nonce-${nonce}'`,
    "img-src 'self' blob: data:",
    "font-src 'self'",
    `connect-src 'self'${supabase ? ` ${supabase}` : ''}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(dev ? [] : ['upgrade-insecure-requests']),
  ].join('; ');
}

/** `https://x.supabase.co` from a URL; null when it is not an http(s) URL. */
function originOf(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.origin : null;
  } catch {
    return null;
  }
}

/** 128-bit random nonce, base64. */
export function newNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes));
}
