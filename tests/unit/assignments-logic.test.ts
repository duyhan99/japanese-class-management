import { describe, expect, it } from 'vitest';

import {
  assignmentState,
  attachmentObjectPath,
  checkSubmissionFile,
  filterAssignments,
  formatScore,
  formatTags,
  isAttachmentPathOf,
  isSubmissionPathOf,
  nextStatuses,
  parseClassIds,
  parseLinks,
  parseScore,
  parseTags,
  readAssignmentFilter,
  submissionObjectPath,
  SUBMISSION_MAX_BYTES,
} from '@/features/assignments/logic';

const A = '11111111-1111-4111-8111-111111111111';
const S = '22222222-2222-4222-8222-222222222222';
const F = '33333333-3333-4333-8333-333333333333';

describe('checkSubmissionFile (OD-11)', () => {
  it('accepts images, PDF, Word and audio up to 10 MB', () => {
    for (const name of ['bai.pdf', 'anh.JPG', 'a.heic', 'b.docx', 'c.m4a', 'd.mp3', 'e.png'])
      expect(checkSubmissionFile({ name, size: 1000 }).ok).toBe(true);
    expect(checkSubmissionFile({ name: 'a.pdf', size: SUBMISSION_MAX_BYTES }).ok).toBe(true);
  });
  it('refuses HTML, SVG, executables, PowerPoint and big files', () => {
    for (const name of ['x.html', 'x.svg', 'x.exe', 'x.pptx', 'x', 'x.pdf.exe'])
      expect(checkSubmissionFile({ name, size: 10 })).toEqual({ ok: false, error: 'type' });
    expect(checkSubmissionFile({ name: 'a.pdf', size: SUBMISSION_MAX_BYTES + 1 })).toEqual({
      ok: false,
      error: 'size',
    });
    expect(checkSubmissionFile({ name: 'a.pdf', size: 0 })).toEqual({ ok: false, error: 'size' });
  });
});

describe('submission paths', () => {
  it('builds and recognises <assignment>/<student>/<uuid>.<ext>', () => {
    const p = submissionObjectPath(A, S, F, 'pdf');
    expect(p).toBe(`${A}/${S}/${F}.pdf`);
    expect(isSubmissionPathOf(A, S, p)).toBe(true);
  });
  it('refuses another folder or traversal', () => {
    expect(isSubmissionPathOf(A, F, `${A}/${S}/${F}.pdf`)).toBe(false);
    expect(isSubmissionPathOf(A, S, `${A}/${S}/../x.pdf`)).toBe(false);
    expect(isSubmissionPathOf(A, S, `${A}/${S}/${F}.pdf/x`)).toBe(false);
  });
});

describe('assignmentState', () => {
  const now = Date.parse('2026-12-08T10:00:00Z');
  it('is open before the due time and overdue after it', () => {
    expect(assignmentState({ status: 'published', dueAt: '2026-12-09T00:00:00Z' }, now)).toBe(
      'open',
    );
    expect(assignmentState({ status: 'published', dueAt: '2026-12-08T09:59:00Z' }, now)).toBe(
      'overdue',
    );
    expect(assignmentState({ status: 'published', dueAt: null }, now)).toBe('open');
  });
  it('follows draft and closed', () => {
    expect(assignmentState({ status: 'draft', dueAt: null }, now)).toBe('draft');
    expect(assignmentState({ status: 'closed', dueAt: '2030-01-01T00:00:00Z' }, now)).toBe(
      'closed',
    );
  });
  it('allows draft → published → closed → published', () => {
    expect(nextStatuses('draft')).toEqual(['published']);
    expect(nextStatuses('published')).toEqual(['closed']);
    expect(nextStatuses('closed')).toEqual(['published']);
  });
});

describe('scores', () => {
  it('parses a comma or a dot', () => {
    expect(parseScore('8,5')).toBe(8.5);
    expect(parseScore(' 10 ')).toBe(10);
    expect(parseScore('7.25')).toBe(7.25);
    expect(parseScore('abc')).toBeNull();
    expect(parseScore('-1')).toBeNull();
    expect(parseScore('1.234')).toBeNull();
  });
  it('formats with a comma', () => {
    expect(formatScore(8.5)).toBe('8,5');
    expect(formatScore(10)).toBe('10');
  });
});

describe('exercise attachments', () => {
  const id = '11111111-2222-4333-8444-555555555555';

  it('builds a safe object path under the attachment id', () => {
    const path = attachmentObjectPath(id, 'Đề bài 5 (Minna).pdf');
    expect(path).toBe(`${id}/De-bai-5-Minna.pdf`);
    expect(isAttachmentPathOf(id, path)).toBe(true);
  });

  it('refuses paths of another attachment or with traversal', () => {
    expect(isAttachmentPathOf(id, `99999999-2222-4333-8444-555555555555/x.pdf`)).toBe(false);
    expect(isAttachmentPathOf(id, `${id}/../x.pdf`)).toBe(false);
    expect(isAttachmentPathOf(id, `${id}/a/b.pdf`)).toBe(false);
  });

  it('parses links one per line', () => {
    expect(parseLinks('')).toEqual({ ok: true, urls: [] });
    expect(parseLinks(' https://a.example/x \n\nhttps://b.example\nhttps://a.example/x')).toEqual({
      ok: true,
      urls: ['https://a.example/x', 'https://b.example'],
    });
    expect(parseLinks('http://a.example')).toEqual({ ok: false });
    expect(parseLinks('https://a.example\njavascript:alert(1)')).toEqual({ ok: false });
  });
});

describe('parseTags', () => {
  it('splits on commas, trims, collapses spaces and drops duplicates ignoring case', () => {
    expect(parseTags(' N5,  Từ   vựng , viết, n5 ,, Viết')).toEqual({
      ok: true,
      tags: ['N5', 'Từ vựng', 'viết'],
    });
  });
  it('accepts Japanese commas and line breaks', () => {
    expect(parseTags('漢字、読み\nN5')).toEqual({ ok: true, tags: ['漢字', '読み', 'N5'] });
  });
  it('allows an empty box', () => {
    expect(parseTags('  ')).toEqual({ ok: true, tags: [] });
  });
  it('refuses more than 8 tags or a tag longer than 30 characters', () => {
    expect(parseTags('1,2,3,4,5,6,7,8,9')).toEqual({ ok: false, error: 'count' });
    expect(parseTags('a'.repeat(31))).toEqual({ ok: false, error: 'length' });
    expect(parseTags('1,2,3,4,5,6,7,8,8')).toEqual({
      ok: true,
      tags: ['1', '2', '3', '4', '5', '6', '7', '8'],
    });
  });
  it('round-trips through formatTags', () => {
    expect(formatTags(['N5', 'Từ vựng'])).toBe('N5, Từ vựng');
  });
});

describe('assignment list filter', () => {
  const C1 = '11111111-1111-4111-8111-111111111111';
  const C2 = '22222222-2222-4222-8222-222222222222';
  const now = Date.parse('2026-12-10T05:00:00Z');
  const items = [
    { id: 'a', class: { id: C1 }, status: 'draft' as const, dueAt: null, tags: ['N5'] },
    {
      id: 'b',
      class: { id: C1 },
      status: 'published' as const,
      dueAt: '2026-12-01T16:59:00Z',
      tags: ['Từ vựng'],
    },
    { id: 'c', class: { id: C2 }, status: 'published' as const, dueAt: null, tags: ['n5', 'Viết'] },
    { id: 'd', class: { id: C2 }, status: 'closed' as const, dueAt: null, tags: [] },
  ];
  const ids = (f: Parameters<typeof filterAssignments>[1]) =>
    filterAssignments(items, f, now).map((i) => i.id);

  it('reads only valid values from the query string', () => {
    expect(readAssignmentFilter({ class: C1, state: 'overdue', tag: ' N5 ' })).toEqual({
      classId: C1,
      state: 'overdue',
      tag: 'N5',
    });
    expect(readAssignmentFilter({ class: 'x', state: 'nope', tag: ['a', 'b'] })).toEqual({
      classId: null,
      state: null,
      tag: null,
    });
  });
  it('filters by class, state and tag (tag ignores case)', () => {
    expect(ids({ classId: null, state: null, tag: null })).toEqual(['a', 'b', 'c', 'd']);
    expect(ids({ classId: C2, state: null, tag: null })).toEqual(['c', 'd']);
    expect(ids({ classId: null, state: 'overdue', tag: null })).toEqual(['b']);
    expect(ids({ classId: null, state: 'open', tag: null })).toEqual(['c']);
    expect(ids({ classId: null, state: null, tag: 'N5' })).toEqual(['a', 'c']);
    expect(ids({ classId: C1, state: 'draft', tag: 'n5' })).toEqual(['a']);
  });
});

describe('parseClassIds', () => {
  const A1 = '11111111-1111-4111-8111-111111111111';
  const A2 = '22222222-2222-4222-8222-222222222222';
  it('keeps the ticked classes in order, without duplicates', () => {
    expect(parseClassIds([A2, A1, A2.toUpperCase()])).toEqual([A2, A1]);
  });
  it('needs at least one class and at most 20', () => {
    expect(parseClassIds([])).toBeNull();
    const many = Array.from(
      { length: 21 },
      (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
    );
    expect(parseClassIds(many)).toBeNull();
    expect(parseClassIds(many.slice(0, 20))).toHaveLength(20);
  });
  it('refuses anything that is not a uuid', () => {
    expect(parseClassIds([A1, 'x'])).toBeNull();
    expect(parseClassIds([A1, new File([], 'f')])).toBeNull();
  });
});
