export type BadgeTone = 'success' | 'danger' | 'warning' | 'neutral' | 'brand';

const tones: Record<BadgeTone, string> = {
  success: 'bg-success-bg text-success',
  danger: 'bg-danger-bg text-danger',
  warning: 'bg-warning-bg text-warning',
  neutral: 'bg-neutral-bg text-neutral',
  brand: 'bg-brand-soft text-brand-ink',
};

/** Status pill with the sticker outline: always text + symbol, never colour alone. */
export function Badge({ tone, mark, label }: { tone: BadgeTone; mark: string; label: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-[13px] leading-tight font-semibold whitespace-nowrap shadow-sticker ${tones[tone]}`}
    >
      <span aria-hidden="true">{mark}&nbsp;</span>
      {label}
    </span>
  );
}
