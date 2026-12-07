import { ui } from '@/components/ui/styles';
import { vi } from '@/lib/i18n/vi';

/** One grey block of the loading skeleton (shimmer: globals.css `.skeleton`). */
function Bone({ className }: { className: string }) {
  return <div aria-hidden="true" className={`skeleton rounded-control ${className}`} />;
}

/**
 * Shown by the route's loading.tsx while a page waits for its data (each round
 * trip to the database takes about a second, OD-35), so a tap gives feedback at
 * once instead of a frozen screen. Shaped like the usual page: header, a wide
 * card, then a grid of cards. Screen readers hear "Đang tải…".
 */
export function PageSkeleton({ variant = 'teacher' }: { variant?: 'teacher' | 'student' }) {
  const student = variant === 'student';
  return (
    <>
      <div role="status" className="flex flex-col gap-2.5">
        <span className="sr-only">{vi.common.loading}</span>
        <Bone className="h-4 w-28" />
        <Bone className={student ? 'h-7 w-44' : 'h-9 w-56'} />
        <Bone className="h-4 w-full max-w-md" />
      </div>
      <div aria-hidden="true" className={`${ui.card} flex flex-col gap-3 p-5 md:p-6`}>
        <Bone className="h-5 w-40" />
        <Bone className="h-16 w-full" />
        <Bone className="h-16 w-full" />
      </div>
      <div
        aria-hidden="true"
        className={student ? 'grid gap-4 md:grid-cols-3' : 'grid gap-4 sm:grid-cols-3'}
      >
        {[0, 1, 2].map((i) => (
          <div key={i} className={`${ui.card} flex flex-col gap-3 p-5`}>
            <Bone className="size-10 rounded-full" />
            <Bone className="h-4 w-24" />
            <Bone className="h-7 w-16" />
          </div>
        ))}
      </div>
    </>
  );
}
