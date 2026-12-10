/**
 * Assignments and submissions (Phase 8c, OD-11): pure rules.
 * The Storage bucket `submissions` enforces the same type and size limits.
 */

import { isHttpsUrl } from '@/features/locations/logic';
import { extensionOf, safeObjectName } from '@/features/materials/logic';

export const ASSIGNMENT_STATUSES = ['draft', 'published', 'closed'] as const;
export type AssignmentStatus = (typeof ASSIGNMENT_STATUSES)[number];

export const SUBMISSION_MAX_BYTES = 10 * 1024 * 1024;
export const SUBMISSION_MAX_FILES = 5;
export const DEFAULT_MAX_SCORE = 10;

/** Student file types (OD-11): images, PDF, Word, audio. No HTML, SVG, executables. */
export const SUBMISSION_TYPES: Readonly<Record<string, string>> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  heic: 'image/heic',
  heif: 'image/heif',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
};

export const SUBMISSION_ACCEPT = Object.keys(SUBMISSION_TYPES)
  .map((e) => `.${e}`)
  .join(',');

export type SubmissionFileCheck =
  { ok: true; contentType: string; ext: string } | { ok: false; error: 'type' | 'size' | 'name' };

/** Checks one file a student picked (type by extension, ≤ 10 MB). */
export function checkSubmissionFile(f: { name: string; size: number }): SubmissionFileCheck {
  const name = f.name.trim();
  if (name === '' || name.length > 200) return { ok: false, error: 'name' };
  const ext = extensionOf(name);
  const contentType = SUBMISSION_TYPES[ext];
  if (!contentType) return { ok: false, error: 'type' };
  if (!Number.isInteger(f.size) || f.size < 1 || f.size > SUBMISSION_MAX_BYTES)
    return { ok: false, error: 'size' };
  return { ok: true, contentType, ext };
}

const UUID = '[0-9a-f-]{36}';

/** Object path `<assignment>/<student>/<uuid>.<ext>` (matches the DB check). */
export function submissionObjectPath(
  assignmentId: string,
  studentId: string,
  fileId: string,
  ext: string,
): string {
  return `${assignmentId}/${studentId}/${fileId}.${ext}`;
}

/** True when `path` lies in this student's folder of this assignment. */
export function isSubmissionPathOf(assignmentId: string, studentId: string, path: string): boolean {
  return (
    path.startsWith(`${assignmentId}/${studentId}/`) &&
    new RegExp(`^${UUID}/${UUID}/${UUID}\\.[a-z0-9]{1,5}$`).test(path)
  );
}

export type AssignmentState = 'draft' | 'open' | 'overdue' | 'closed';

/** What an assignment looks like right now (overdue = published, due time passed). */
export function assignmentState(
  a: { status: AssignmentStatus; dueAt: string | null },
  nowMs: number,
): AssignmentState {
  if (a.status === 'draft') return 'draft';
  if (a.status === 'closed') return 'closed';
  return a.dueAt && Date.parse(a.dueAt) < nowMs ? 'overdue' : 'open';
}

/** Statuses the Teacher can move to from here (reopen = closed → published). */
export function nextStatuses(status: AssignmentStatus): AssignmentStatus[] {
  if (status === 'draft') return ['published'];
  if (status === 'published') return ['closed'];
  return ['published'];
}

/** Score as the teacher types it ("8,5" or "8.5") → number with ≤ 2 decimals, or null. */
export function parseScore(input: string): number | null {
  const s = input.trim().replace(',', '.');
  if (!/^\d{1,4}(\.\d{1,2})?$/.test(s)) return null;
  return Number(s);
}

/** "10", "8,5" (Vietnamese decimal comma). */
export function formatScore(n: number): string {
  return String(Math.round(n * 100) / 100).replace('.', ',');
}

// ---------------------------------------------------------------------------
// Exercise attachments (files in bucket `assignments`, or https links)
// ---------------------------------------------------------------------------

/** At most this many files and links per assignment (also enforced in the DB). */
export const ATTACHMENT_MAX_COUNT = 10;

/** Object path `<attachment id>/<safe name>` (matches the DB check). */
export function attachmentObjectPath(attachmentId: string, name: string): string {
  return `${attachmentId}/${safeObjectName(name)}`;
}

/** True when `path` is the object path of this attachment. */
export function isAttachmentPathOf(attachmentId: string, path: string): boolean {
  return (
    path.startsWith(`${attachmentId}/`) && new RegExp(`^${UUID}/[A-Za-z0-9._-]{1,100}$`).test(path)
  );
}

export type LinksParse = { ok: true; urls: string[] } | { ok: false };

/** Links typed one per line: blank lines ignored, duplicates dropped, each https. */
export function parseLinks(text: string): LinksParse {
  const urls: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    const url = line.trim();
    if (url === '') continue;
    if (!isHttpsUrl(url)) return { ok: false };
    if (!urls.includes(url)) urls.push(url);
  }
  return { ok: true, urls };
}

// ---------------------------------------------------------------------------
// Source (textbook) and free-text tags (owner, 10-Dec-2026)
// ---------------------------------------------------------------------------

export const SOURCE_MAX = 100;
export const TAGS_MAX = 8;
export const TAG_MAX_LENGTH = 30;

export type TagsParse = { ok: true; tags: string[] } | { ok: false; error: 'count' | 'length' };

/**
 * Tags typed in one box, separated by commas ("N5, Từ vựng, Viết"): trimmed,
 * inner spaces collapsed, blanks ignored, duplicates (ignoring case) dropped.
 * At most 8 tags of 30 characters each (the DB checks the same).
 */
export function parseTags(text: string): TagsParse {
  const tags: string[] = [];
  const seen = new Set<string>();
  for (const part of text.split(/[,，、\r\n]/)) {
    const tag = part.trim().replace(/\s+/g, ' ');
    if (tag === '') continue;
    if (tag.length > TAG_MAX_LENGTH) return { ok: false, error: 'length' };
    const key = tag.toLocaleLowerCase('vi');
    if (seen.has(key)) continue;
    seen.add(key);
    tags.push(tag);
  }
  if (tags.length > TAGS_MAX) return { ok: false, error: 'count' };
  return { ok: true, tags };
}

/** Tags back in the box: "N5, Từ vựng, Viết". */
export function formatTags(tags: readonly string[]): string {
  return tags.join(', ');
}

export type AssignmentFilter = {
  classId: string | null;
  state: AssignmentState | null;
  tag: string | null;
};

const STATES: readonly AssignmentState[] = ['draft', 'open', 'overdue', 'closed'];

/** Reads the list filter from the query string; unknown values are ignored. */
export function readAssignmentFilter(params: {
  class?: string | string[];
  state?: string | string[];
  tag?: string | string[];
}): AssignmentFilter {
  const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v.trim() : '');
  const classId = one(params.class);
  const state = one(params.state);
  const tag = one(params.tag);
  return {
    classId: /^[0-9a-f-]{36}$/.test(classId) ? classId : null,
    state: (STATES as readonly string[]).includes(state) ? (state as AssignmentState) : null,
    tag: tag !== '' && tag.length <= TAG_MAX_LENGTH ? tag : null,
  };
}

/** Keeps the assignments that match every part of the filter (tag ignores case). */
export function filterAssignments<
  T extends {
    class: { id: string };
    status: AssignmentStatus;
    dueAt: string | null;
    tags: string[];
  },
>(items: T[], filter: AssignmentFilter, nowMs: number): T[] {
  const tag = filter.tag?.toLocaleLowerCase('vi') ?? null;
  return items.filter(
    (it) =>
      (!filter.classId || it.class.id === filter.classId) &&
      (!filter.state || assignmentState(it, nowMs) === filter.state) &&
      (!tag || it.tags.some((t) => t.toLocaleLowerCase('vi') === tag)),
  );
}

// ---------------------------------------------------------------------------
// One assignment for several classes (owner, 10-Dec-2026): one independent
// assignment per class (own due date, submissions and grades).
// ---------------------------------------------------------------------------

/** At most this many classes in one go. */
export const CLASSES_MAX = 20;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Classes ticked on the form: uuids, duplicates dropped, 1..CLASSES_MAX. */
export function parseClassIds(values: readonly unknown[]): string[] | null {
  const ids: string[] = [];
  for (const v of values) {
    if (typeof v !== 'string' || !UUID_RE.test(v.trim())) return null;
    const id = v.trim().toLowerCase();
    if (!ids.includes(id)) ids.push(id);
  }
  return ids.length >= 1 && ids.length <= CLASSES_MAX ? ids : null;
}
