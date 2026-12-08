import { Icon } from '@/components/shared/icon';
import { formatBytes, linkHost } from '@/features/materials/logic';

import type { Attachment } from '../queries';

/** One exercise file (download route) or link, with its size or host. */
export function AttachmentLink({ item }: { item: Attachment }) {
  const isFile = item.kind === 'file';
  const href = isFile ? `/api/assignments/attachments/${item.id}` : (item.url ?? '#');
  const label = isFile ? (item.fileName ?? '') : (item.url ?? '');
  const meta = isFile
    ? item.sizeBytes
      ? formatBytes(item.sizeBytes)
      : null
    : item.url
      ? linkHost(item.url)
      : null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="flex min-w-0 flex-1 items-start gap-2 no-underline"
    >
      <Icon name={isFile ? 'download' : 'link'} size={18} className="mt-0.5 flex-none" />
      <span className="flex min-w-0 flex-col">
        <span className="font-semibold break-all underline">{label}</span>
        {meta ? <span className="text-[13px] text-muted-foreground">{meta}</span> : null}
      </span>
    </a>
  );
}
