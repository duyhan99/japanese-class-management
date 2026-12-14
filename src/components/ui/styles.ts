/**
 * Shared Tailwind class sets ("Aqua Splash × Sticker", docs: design.md).
 * Radii: control 12px < row 14px < card 20px < hero 24px; pills for badges,
 * chips and avatars. Touch targets ≥ 44px. One btnPrimary per screen.
 *
 * Soft UI (12-Dec-2026): cards, buttons, chips and icon buttons carry the layered
 * lavender shadows (`shadow-soft*`, `shadow-btn`); fields get an inset shadow.
 *
 * Every button shares BTN: the same 44px height, padding, radius and type, and
 * a 1px border (transparent where unseen) so a filled and an outlined button
 * side by side line up exactly. Variants change colours only.
 */
const BTN =
  'inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-control px-4 py-2 text-center text-[15px] leading-snug font-semibold no-underline transition-[transform,background-color,box-shadow] duration-150 disabled:opacity-60 motion-safe:active:scale-[0.97]';

export const ui = {
  btnPrimary: `${BTN} border border-transparent bg-primary text-primary-foreground shadow-btn hover:bg-primary-hover active:shadow-soft-sm`,
  btnSecondary: `${BTN} border border-input bg-card text-foreground shadow-soft-sm hover:bg-brand-soft`,
  btnSoft: `${BTN} border border-transparent bg-brand-soft text-primary hover:bg-brand`,
  btnDanger: `${BTN} border border-danger-border bg-card text-danger shadow-soft-sm hover:bg-danger-bg`,
  btnDangerSolid: `${BTN} border border-transparent bg-danger text-primary-foreground shadow-soft-sm hover:opacity-90`,
  /** Square icon-only button (needs aria-label). */
  btnIcon:
    'inline-flex size-11 flex-none items-center justify-center rounded-control border border-input bg-card text-foreground shadow-soft-sm no-underline transition-[transform,background-color,box-shadow] duration-150 hover:bg-brand-soft motion-safe:active:scale-[0.94]',
  input:
    'h-11 w-full rounded-control border border-input bg-card px-3.5 text-base text-foreground shadow-inset placeholder:text-muted-foreground focus-visible:ring-4 focus-visible:ring-primary/15',
  label: 'flex flex-col gap-1.5 text-sm font-semibold',
  card: 'rounded-card border border-card-edge bg-card shadow-soft',
  /** Card padding + vertical rhythm used by most cards. */
  cardBody: 'flex flex-col gap-3.5 p-5 md:p-6',
  /** Clickable card: lifts on hover. */
  cardLink:
    'rounded-card border border-card-edge bg-card text-foreground no-underline shadow-soft transition hover:-translate-y-0.5 hover:shadow-lift',
  cardTip: 'rounded-card border border-tip-border bg-tip-bg',
  cardBrand: 'rounded-card bg-brand-soft text-brand-ink',
  cardDashed: 'rounded-card border-2 border-dashed border-input',
  /** <details> danger zone. */
  cardDanger: 'rounded-card border border-danger-border bg-card shadow-soft',
  /** <summary> of a collapsible card: whole row is the 44px+ target. */
  summary:
    'flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-5 font-bold md:px-6 [&::-webkit-details-marker]:hidden',
  cardTitle: 'text-lg leading-snug font-bold',
  hint: 'text-[13px] text-muted-foreground',
  /** Row inside a list card. */
  row: 'flex items-center gap-3 rounded-row px-3 py-2.5 hover:bg-background',
  chip: 'inline-flex h-11 items-center gap-1.5 rounded-full border border-input bg-card px-4 text-sm font-semibold text-foreground shadow-soft-sm no-underline transition-[transform,background-color] duration-150 hover:bg-brand-soft motion-safe:active:scale-[0.97]',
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
