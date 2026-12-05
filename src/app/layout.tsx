import type { Metadata, Viewport } from 'next';

import { vi } from '@/lib/i18n/vi';

import './globals.css';

export const metadata: Metadata = {
  title: vi.app.name,
  description: vi.app.tagline,
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi">
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
