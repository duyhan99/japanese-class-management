import { describe, expect, it } from 'vitest';

import {
  assignmentState,
  attachmentObjectPath,
  checkSubmissionFile,
  formatScore,
  isAttachmentPathOf,
  isSubmissionPathOf,
  nextStatuses,
  parseLinks,
  parseScore,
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
