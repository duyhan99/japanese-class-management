import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

import { getSupabasePublicEnv } from '@/lib/env';
import { buildCsp, newNonce } from '@/lib/security/csp';

/**
 * Paths that require a signed-in user. Role checks (teacher vs student, forced
 * password change) happen in the /t and /s layouts, which read profiles.role —
 * the proxy stays free of database queries (OD-35 latency).
 */
const PROTECTED_PREFIXES = ['/t', '/s', '/change-password'];

export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/**
 * Refreshes the Supabase auth cookies and performs coarse route gating.
 * This is NOT a security boundary (RLS is) — it only gives a clean redirect.
 */
export async function updateSession(request: NextRequest) {
  // SEC-09: a fresh nonce per request, on the request (Next.js tags its inline
  // scripts with it) and on the response (the browser enforces it).
  const { url, publishableKey } = getSupabasePublicEnv();
  const csp = buildCsp(newNonce(), {
    dev: process.env.NODE_ENV === 'development',
    supabaseOrigin: url,
  });
  request.headers.set('Content-Security-Policy', csp);
  const withCsp = (res: NextResponse) => {
    res.headers.set('Content-Security-Policy', csp);
    return res;
  };

  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  // Do not run code between createServerClient and getClaims (session refresh).
  const { data } = await supabase.auth.getClaims();
  const signedIn = !!data?.claims;

  if (!signedIn && isProtectedPath(request.nextUrl.pathname)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/login';
    loginUrl.search = '';
    loginUrl.searchParams.set('next', request.nextUrl.pathname);
    return NextResponse.redirect(loginUrl);
  }

  return withCsp(response);
}
