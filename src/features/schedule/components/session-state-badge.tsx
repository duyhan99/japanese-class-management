import { Badge } from '@/components/shared/badge';
import { vi } from '@/lib/i18n/vi';

import type { SessionState } from '../logic';

const t = vi.schedule.state;

export function SessionStateBadge({ state }: { state: SessionState }) {
  if (state === 'cancelled') return <Badge tone="danger" mark="✕" label={t.cancelled} />;
  if (state === 'done') return <Badge tone="neutral" mark="✓" label={t.done} />;
  return <Badge tone="brand" mark="●" label={t.upcoming} />;
}
