import type { AccountStatusView } from '@/features/accounts/logic';
import { vi } from '@/lib/i18n/vi';

// Status is always text + symbol, never colour alone.
const styles: Record<AccountStatusView, { cls: string; label: string; mark: string }> = {
  active: { cls: 'bg-success-bg text-success', label: vi.status.active, mark: '✓' },
  inactive: { cls: 'bg-danger-bg text-danger', label: vi.status.inactive, mark: '!' },
  mustChangePassword: {
    cls: 'bg-warning-bg text-warning',
    label: vi.status.mustChangePassword,
    mark: '◐',
  },
  noAccount: { cls: 'bg-neutral-bg text-neutral', label: vi.status.noAccount, mark: '○' },
  recordInactive: { cls: 'bg-danger-bg text-danger', label: vi.status.recordInactive, mark: '!' },
  erased: { cls: 'bg-neutral-bg text-neutral', label: vi.status.erased, mark: '∅' },
};

export function AccountStatusBadge({ status }: { status: AccountStatusView }) {
  const s = styles[status];
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-[13px] font-semibold whitespace-nowrap ${s.cls}`}
    >
      <span aria-hidden="true">{s.mark}&nbsp;</span>
      {s.label}
    </span>
  );
}
