import { Badge, type BadgeTone } from '@/components/shared/badge';
import { vi } from '@/lib/i18n/vi';

import type { TuitionStatus } from '../logic';

const look: Record<TuitionStatus, { tone: BadgeTone; mark: string }> = {
  paid: { tone: 'success', mark: '✓' },
  waived: { tone: 'neutral', mark: '–' },
  upcoming: { tone: 'brand', mark: '○' },
  unpaid: { tone: 'warning', mark: '•' },
  overdue: { tone: 'danger', mark: '!' },
};

export function TuitionStatusBadge({ status }: { status: TuitionStatus }) {
  return (
    <Badge tone={look[status].tone} mark={look[status].mark} label={vi.tuition.status[status]} />
  );
}
