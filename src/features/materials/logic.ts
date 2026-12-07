/**
 * Materials (Phase 8b, OD-11/OD-40): pure rules for files and links.
 * The Storage bucket enforces the same type and size limits server-side.
 */

export const MATERIAL_MAX_BYTES = 20 * 1024 * 1024;
export const MATERIAL_KINDS = ['file', 'link'] as const;
export type MaterialKind = (typeof MATERIAL_KINDS)[number];

/** Allowed extensions and their content type (OD-11). No HTML, SVG or executables. */
export const MATERIAL_TYPES: Readonly<Record<string, string>> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
  heif: 'image/heif',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
};

/** `accept` attribute for the file input. */
export const MATERIAL_ACCEPT = Object.keys(MATERIAL_TYPES)
  .map((e) => `.${e}`)
  .join(',');

export type FileCheck =
  { ok: true; contentType: string; ext: string } | { ok: false; error: 'type' | 'size' | 'name' };

/** Lower-case extension without the dot, or '' when there is none. */
export function extensionOf(name: string): string {
  const i = name.lastIndexOf('.');
  return i > 0 && i < name.length - 1 ? name.slice(i + 1).toLowerCase() : '';
}

/**
 * Checks a file the teacher picked. The content type is decided by the
 * extension (browsers report HEIC and audio types inconsistently), so a file
 * renamed to .pdf is still stored as a PDF and never served as HTML.
 */
export function checkMaterialFile(f: { name: string; size: number }): FileCheck {
  const name = f.name.trim();
  if (name === '' || name.length > 200) return { ok: false, error: 'name' };
  const ext = extensionOf(name);
  const contentType = MATERIAL_TYPES[ext];
  if (!contentType) return { ok: false, error: 'type' };
  if (!Number.isInteger(f.size) || f.size < 1 || f.size > MATERIAL_MAX_BYTES)
    return { ok: false, error: 'size' };
  return { ok: true, contentType, ext };
}

/**
 * Storage-safe object name: ASCII letters, digits, dot, dash and underscore
 * (Vietnamese accents removed, đ → d), at most 100 characters, keeping the
 * extension. The original name is stored separately for display/download.
 */
export function safeObjectName(name: string): string {
  const ext = extensionOf(name);
  const base = ext ? name.slice(0, name.length - ext.length - 1) : name;
  const ascii = base
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[đĐ]/g, (c) => (c === 'đ' ? 'd' : 'D'))
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '')
    .slice(0, 90);
  return `${ascii || 'file'}${ext ? `.${ext}` : ''}`;
}

/** Object path `<material id>/<safe name>` (matches the DB check). */
export function materialObjectPath(materialId: string, name: string): string {
  return `${materialId}/${safeObjectName(name)}`;
}

/** True when `path` is the object path issued for this material. */
export function isPathOf(materialId: string, path: string): boolean {
  return (
    path.startsWith(`${materialId}/`) &&
    /^[0-9a-f-]{36}\/[A-Za-z0-9._-]{1,100}$/.test(path) &&
    !path.includes('..')
  );
}

/** "1,2 MB", "850 KB" (Vietnamese decimal comma). */
export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(mb < 10 ? 1 : 0).replace('.', ',')} MB`;
}

/** Host of a link for display ("drive.google.com"), or the raw text. */
export function linkHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}
