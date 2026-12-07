import { vi } from '@/lib/i18n/vi';

import { CLASS_STATUSES, type ClassStatus } from '../logic';

/** Read-only OD-34 lifecycle as steps: done (✓), current, later. */
export function ClassStepper({ status }: { status: ClassStatus }) {
  const at = CLASS_STATUSES.indexOf(status);
  return (
    <ol aria-label={vi.classes.lifecycle.heading} className="flex flex-wrap gap-x-1 gap-y-2">
      {CLASS_STATUSES.map((s, i) => {
        const done = i < at;
        const current = i === at;
        return (
          <li
            key={s}
            aria-current={current ? 'step' : undefined}
            className={`inline-flex items-center gap-1.5 text-[13px] ${
              current
                ? 'font-bold text-foreground'
                : done
                  ? 'text-primary'
                  : 'text-muted-foreground'
            }`}
          >
            <span
              aria-hidden="true"
              className={`grid size-6 place-items-center rounded-full text-xs font-bold ${
                current
                  ? 'bg-primary text-primary-foreground shadow-sticker'
                  : done
                    ? 'bg-brand-soft text-brand-ink'
                    : 'border border-border bg-card'
              }`}
            >
              {done ? '✓' : i + 1}
            </span>
            {vi.classes.status[s]}
            {i < CLASS_STATUSES.length - 1 ? (
              <span aria-hidden="true" className="mx-1 h-px w-4 bg-border" />
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
