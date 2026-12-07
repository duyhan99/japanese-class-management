import { formatBytes, linkHost, type MaterialKind } from '../logic';

/** "bai-1.pdf · 1,2 MB" for a file, "drive.google.com" for a link. */
export function materialMeta(m: {
  kind: MaterialKind;
  fileName: string | null;
  sizeBytes: number | null;
  url: string | null;
}): string {
  if (m.kind === 'link') return m.url ? linkHost(m.url) : '';
  return [m.fileName, m.sizeBytes ? formatBytes(m.sizeBytes) : null].filter(Boolean).join(' · ');
}
