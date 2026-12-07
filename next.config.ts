import type { NextConfig } from 'next';

// SEC-17 baseline headers. The nonce-based CSP (SEC-09, including
// frame-ancestors 'none') is set per request in src/lib/supabase/proxy.ts.
// No CSP here: on Cloudflare Workers (ADR-013) a static CSP header from this
// list replaces the proxy's one instead of adding to it. Files the proxy
// skips are still protected from framing by X-Frame-Options.
const securityHeaders = [
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // Avatar upload (OD-31) goes through a server action: 2 MB file + form overhead.
  experimental: { serverActions: { bodySizeLimit: '3mb' } },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default nextConfig;
