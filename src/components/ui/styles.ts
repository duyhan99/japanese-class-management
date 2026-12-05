/** Shared Tailwind class sets (Aqua Splash identity). Touch targets ≥ 44px. */
export const ui = {
  btnPrimary:
    'inline-flex h-12 items-center justify-center rounded-xl bg-primary px-5 font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-60',
  btnSecondary:
    'inline-flex h-11 items-center justify-center rounded-xl border border-input bg-card px-4 font-medium text-foreground hover:bg-brand-soft disabled:opacity-60',
  btnSoft:
    'inline-flex h-11 items-center justify-center rounded-xl bg-brand-soft px-4 font-semibold text-primary hover:bg-brand disabled:opacity-60',
  input:
    'h-12 w-full rounded-xl border border-input bg-card px-3.5 text-base text-foreground placeholder:text-muted-foreground',
  label: 'flex flex-col gap-1.5 text-sm font-semibold',
  card: 'rounded-2xl border border-border bg-card',
  alertError: 'rounded-xl bg-danger-bg px-3.5 py-3 text-sm text-danger',
  alertSuccess: 'rounded-xl bg-success-bg px-3.5 py-3 text-sm text-success',
} as const;
