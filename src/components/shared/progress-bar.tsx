/**
 * Thin progress bar drawn in SVG, so its width is an attribute, not an inline
 * style (CSP style-src has no 'unsafe-inline'). Decorative: the numbers are in
 * the text next to it. The bar fills from zero when it appears (`.anim-fill`).
 */
export function ProgressBar({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      className="block h-2 w-full overflow-hidden rounded-full"
    >
      <rect width="100%" height="100%" rx="4" className="fill-neutral-bg" />
      {pct > 0 ? (
        <rect width={`${pct}%`} height="100%" rx="4" className="anim-fill fill-primary" />
      ) : null}
    </svg>
  );
}
