import type { Metadata, Viewport } from 'next';
import { Be_Vietnam_Pro, Noto_Sans_JP } from 'next/font/google';
import { connection } from 'next/server';

import { vi } from '@/lib/i18n/vi';

import './globals.css';

const beVietnam = Be_Vietnam_Pro({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-be-vietnam',
  display: 'swap',
});

// Japanese glyphs (class names, materials). Not preloaded: only needed where kana/kanji appear.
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
  themeColor: '#85CED1',
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Every page is rendered per request so Next.js can put the CSP nonce
  // (SEC-09, set in the proxy) on its scripts; a prerendered page would carry none.
  await connection();
  return (
    <html lang="vi" className={`${beVietnam.variable} ${notoJp.variable}`}>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
