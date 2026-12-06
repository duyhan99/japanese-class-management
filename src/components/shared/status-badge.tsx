import type { AccountStatusView } from '@/features/accounts/logic';
import { vi } from '@/lib/i18n/vi';

import { Badge, type BadgeTone } from './badge';

// Status is always text + symbol, never colour alone.
const styles: Record<AccountStatusView, { tone: BadgeTone; label: string; mark: string }> = {
  active: { tone: 'success', label: vi.status.active, mark: '✓' },
  inactive: { tone: 'danger', label: vi.status.inactive, mark: '!' },
  mustChangePassword: { tone: 'warning', label: vi.status.mustChangePassword, mark: '◐' },
  noAccount: { tone: 'neutral', label: vi.status.noAccount, mark: '○' },
  recordInactive: { tone: 'danger', label: vi.status.recordInactive, mark: '!' },
  erased: { tone: 'neutral', label: vi.status.erased, mark: '∅' },
};

export function AccountStatusBadge({ status }: { status: AccountStatusView }) {
  const s = styles[status];
  return <Badge tone={s.tone} mark={s.mark} label={s.label} />;
}
