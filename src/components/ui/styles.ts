/**
 * Shared Tailwind class sets ("Aqua Splash × Sticker", docs: design.md).
 * Radii: control 12px < row 14px < card 20px < hero 24px; pills for badges,
 * chips and avatars. Touch targets ≥ 44px. One btnPrimary per screen.
 */
export const ui = {
  btnPrimary:
    'inline-flex h-12 items-center justify-center gap-2 rounded-control bg-primary px-5 font-semibold text-primary-foreground no-underline shadow-press hover:bg-primary-hover disabled:opacity-60',
  btnSecondary:
    'inline-flex h-11 items-center justify-center gap-2 rounded-control border border-input bg-card px-4 font-medium text-foreground no-underline hover:bg-brand-soft disabled:opacity-60',
  btnSoft:
    'inline-flex h-11 items-center justify-center gap-2 rounded-control bg-brand-soft px-4 font-semibold text-primary no-underline hover:bg-brand disabled:opacity-60',
  btnDanger:
    'inline-flex h-11 items-center justify-center gap-2 rounded-control border border-danger-border bg-card px-4 font-semibold text-danger no-underline hover:bg-danger-bg disabled:opacity-60',
  /** Square icon-only button (needs aria-label). */
  btnIcon:
    'inline-flex size-11 flex-none items-center justify-center rounded-control border border-input bg-card text-foreground no-underline hover:bg-brand-soft',
  input:
    'h-12 w-full rounded-control border border-input bg-card px-3.5 text-base text-foreground placeholder:text-muted-foreground',
  label: 'flex flex-col gap-1.5 text-sm font-semibold',
  card: 'rounded-card border border-border bg-card',
  /** Card padding + vertical rhythm used by most cards. */
  cardBody: 'flex flex-col gap-3.5 p-5 md:p-6',
  /** Clickable card: lifts on hover. */
  cardLink:
    'rounded-card border border-border bg-card text-foreground no-underline transition hover:-translate-y-0.5 hover:shadow-lift',
  cardTip: 'rounded-card border border-tip-border bg-tip-bg',
  cardBrand: 'rounded-card bg-brand-soft text-brand-ink',
  cardDashed: 'rounded-card border-2 border-dashed border-input',
  /** <details> danger zone. */
  cardDanger: 'rounded-card border border-danger-border bg-card',
  /** <summary> of a collapsible card: whole row is the 44px+ target. */
  summary:
    'flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-5 font-bold md:px-6 [&::-webkit-details-marker]:hidden',
  cardTitle: 'text-lg leading-snug font-bold',
  hint: 'text-[13px] text-muted-foreground',
  /** Row inside a list card. */
  row: 'flex items-center gap-3 rounded-row px-3 py-2.5 hover:bg-background',
  chip: 'inline-flex h-11 items-center gap-1.5 rounded-full border border-input bg-card px-4 text-sm font-semibold text-foreground no-underline hover:bg-brand-soft',
  chipActive:
    'inline-flex h-11 items-center gap-1.5 rounded-full border border-foreground bg-foreground px-4 text-sm font-semibold text-card no-underline',
  sticker: 'shadow-sticker',
  eyebrowJa: 'font-jp text-sm font-medium text-accent-torii',
  alertError: 'rounded-control bg-danger-bg px-3.5 py-3 text-sm text-danger',
  alertSuccess: 'rounded-control bg-success-bg px-3.5 py-3 text-sm text-success',
} as const;

/** Class colour (classTone in features/classes/logic): light fills, dark text on top. */
export const classToneBg = {
  aqua: 'bg-brand',
  gold: 'bg-class-n4',
  sky: 'bg-avatar-sky-bg',
  pink: 'bg-avatar-pink-bg',
} as const;

/** Session blocks on the week grid: the class colour's light tint + readable ink. */
export const classToneBlock = {
  aqua: 'bg-brand-soft text-brand-ink',
  gold: 'bg-warning-bg text-warning',
  sky: 'bg-avatar-sky-bg text-avatar-sky',
  pink: 'bg-avatar-pink-bg text-avatar-pink',
} as const;
