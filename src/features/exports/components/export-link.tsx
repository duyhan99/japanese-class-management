import { Icon } from '@/components/shared/icon';
import { ui } from '@/components/ui/styles';
import { vi } from '@/lib/i18n/vi';

/** Plain download link to a teacher CSV export (OD-29); no prefetch. */
export function ExportLink({ href, label = vi.exports.button }: { href: string; label?: string }) {
  return (
    <a href={href} download className={ui.btnSecondary} title={vi.exports.hint}>
      <Icon name="download" size={18} />
      {label}
    </a>
  );
}
