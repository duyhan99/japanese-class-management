import { Badge } from '@/components/shared/badge';
import { vi } from '@/lib/i18n/vi';

import type { EnrollmentStatus } from '../logic';

const t = vi.enrollments.status;

export function EnrollmentStatusBadge({ status }: { status: EnrollmentStatus }) {
  if (status === 'active') return <Badge tone="success" mark="✓" label={t.active} />;
  if (status === 'completed') return <Badge tone="brand" mark="★" label={t.completed} />;
  return <Badge tone="neutral" mark="–" label={t.withdrawn} />;
}
