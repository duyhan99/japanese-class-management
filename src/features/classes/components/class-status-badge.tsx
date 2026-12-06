import { Badge, type BadgeTone } from '@/components/shared/badge';
import { vi } from '@/lib/i18n/vi';

import type { ClassStatus } from '../logic';

const look: Record<ClassStatus, { tone: BadgeTone; mark: string }> = {
  draft: { tone: 'neutral', mark: '✎' },
  open: { tone: 'brand', mark: '●' },
  in_progress: { tone: 'success', mark: '▶' },
  closed: { tone: 'neutral', mark: '■' },
  archived: { tone: 'neutral', mark: '▣' },
};

export function ClassStatusBadge({ status }: { status: ClassStatus }) {
  const s = look[status];
  return <Badge tone={s.tone} mark={s.mark} label={vi.classes.status[status]} />;
}
