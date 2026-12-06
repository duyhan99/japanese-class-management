import { ui } from '@/components/ui/styles';
import { vi } from '@/lib/i18n/vi';

/** Plain download link to a teacher CSV export (OD-29); no prefetch. */
export function ExportLink({ href, label = vi.exports.button }: { href: string; label?: string }) {
  return (
    <a href={href} download className={`${ui.btnSecondary} no-underline`} title={vi.exports.hint}>
      {label}
    </a>
  );
}
