'use client';

import { useRouter } from 'next/navigation';

import { Dialog } from '@/components/ui/dialog';

/**
 * Shows an "add" page as a dialog over the list it was opened from (intercepting
 * route in the `@modal` slot). Closing goes back, so the list is where it was.
 * Opening the URL directly (or reloading) still gives the full page.
 */
export function RouteModal({
  title,
  intro,
  size,
  children,
}: {
  title: string;
  intro?: string;
  size?: 'md' | 'lg';
  children: React.ReactNode;
}) {
  const router = useRouter();
  return (
    <Dialog title={title} size={size} onClose={() => router.back()}>
      {intro ? <p className="mb-4 text-sm text-muted-foreground">{intro}</p> : null}
      {children}
    </Dialog>
  );
}
