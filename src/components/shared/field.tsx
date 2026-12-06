import { ui } from '@/components/ui/styles';

/** Labelled input with hint and inline error (aria-describedby / aria-invalid). */
export function Field({
  name,
  idPrefix = 'f',
  label,
  hint,
  error,
  children,
}: {
  name: string;
  /** Distinguishes ids when the same form appears more than once on a page. */
  idPrefix?: string;
  label: string;
  hint?: string;
  error?: string;
  children: (a11y: {
    id: string;
    name: string;
    'aria-invalid': boolean;
    'aria-describedby'?: string;
  }) => React.ReactNode;
}) {
  const id = `${idPrefix}-${name}`;
  const described = [hint ? `${id}-hint` : null, error ? `${id}-error` : null]
    .filter(Boolean)
    .join(' ');
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      {children({
        id,
        name,
        'aria-invalid': Boolean(error),
        'aria-describedby': described || undefined,
      })}
      {hint ? (
        <p id={`${id}-hint`} className="text-[13px] text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className={`${ui.alertError} py-2`}>
          {error}
        </p>
      ) : null}
    </div>
  );
}
