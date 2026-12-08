import { Badge } from '@/components/shared/badge';
import { vi } from '@/lib/i18n/vi';

import type { AssignmentState } from '../logic';

const s = vi.assignments.status;

/** Teacher-side status pill (draft / open / overdue / closed). */
export function AssignmentBadge({ state }: { state: AssignmentState }) {
  switch (state) {
    case 'draft':
      return <Badge tone="neutral" mark="○" label={s.draft} />;
    case 'open':
      return <Badge tone="success" mark="✓" label={s.published} />;
    case 'overdue':
      return <Badge tone="warning" mark="!" label={vi.assignments.overdue} />;
    case 'closed':
      return <Badge tone="neutral" mark="■" label={s.closed} />;
  }
}
