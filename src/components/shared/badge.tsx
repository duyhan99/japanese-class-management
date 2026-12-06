export type BadgeTone = 'success' | 'danger' | 'warning' | 'neutral' | 'brand';

const tones: Record<BadgeTone, string> = {
  success: 'bg-success-bg text-success',
  danger: 'bg-danger-bg text-danger',
  warning: 'bg-warning-bg text-warning',
  neutral: 'bg-neutral-bg text-neutral',
  brand: 'bg-brand-soft text-primary',
};

/** Status pill: always text + symbol, never colour alone. */
export function Badge({ tone, mark, label }: { tone: BadgeTone; mark: string; label: string }) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-[13px] font-semibold whitespace-nowrap ${tones[tone]}`}
    >
      <span aria-hidden="true">{mark}&nbsp;</span>
      {label}
    </span>
  );
}
