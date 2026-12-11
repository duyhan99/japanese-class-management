import type { Metadata, Viewport } from 'next';
import { Noto_Sans_JP } from 'next/font/google';
import { connection } from 'next/server';

import { vi } from '@/lib/i18n/vi';

import './globals.css';

// Text uses the system font (San Francisco on Apple devices, see --font-sans):
// nothing to download. Noto Sans JP is only the fallback for Japanese glyphs on
// devices without a Japanese system font; not preloaded.
const notoJp = Noto_Sans_JP({
  weight: ['500'],
  variable: '--font-noto-jp',
  display: 'swap',
  preload: false,
});

export const metadata: Metadata = {
  title: vi.app.name,
  description: vi.app.tagline,
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#B9C4F8',
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Every page is rendered per request so Next.js can put the CSP nonce
  // (SEC-09, set in the proxy) on its scripts; a prerendered page would carry none.
  await connection();
  return (
    <html lang="vi" className={notoJp.variable}>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
