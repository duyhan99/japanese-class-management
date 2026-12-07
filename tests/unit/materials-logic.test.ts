import { describe, expect, it } from 'vitest';

import {
  checkMaterialFile,
  extensionOf,
  formatBytes,
  isPathOf,
  linkHost,
  materialObjectPath,
  MATERIAL_MAX_BYTES,
  safeObjectName,
} from '@/features/materials/logic';

const ID = '0f8b6f5e-1c2d-4e3f-8a9b-0c1d2e3f4a5b';

describe('checkMaterialFile', () => {
  it('accepts the OD-11 types by extension, case-insensitive', () => {
    expect(checkMaterialFile({ name: 'Bài 1.PDF', size: 1000 })).toEqual({
      ok: true,
      contentType: 'application/pdf',
      ext: 'pdf',
    });
    for (const n of ['a.docx', 'a.pptx', 'a.xlsx', 'a.heic', 'a.m4a', 'a.mp3', 'a.jpg']) {
      expect(checkMaterialFile({ name: n, size: 1 }).ok).toBe(true);
    }
  });

  it('refuses HTML, SVG, executables and files without an extension', () => {
    for (const n of ['a.html', 'a.htm', 'logo.svg', 'setup.exe', 'run.sh', 'README', '.pdf']) {
      expect(checkMaterialFile({ name: n, size: 1 })).toEqual({ ok: false, error: 'type' });
    }
  });

  it('refuses empty, oversize and over-long names', () => {
    expect(checkMaterialFile({ name: 'a.pdf', size: 0 })).toEqual({ ok: false, error: 'size' });
    expect(checkMaterialFile({ name: 'a.pdf', size: MATERIAL_MAX_BYTES + 1 })).toEqual({
      ok: false,
      error: 'size',
    });
    expect(checkMaterialFile({ name: 'a.pdf', size: MATERIAL_MAX_BYTES }).ok).toBe(true);
    expect(checkMaterialFile({ name: `${'a'.repeat(200)}.pdf`, size: 1 })).toEqual({
      ok: false,
      error: 'name',
    });
  });
});

describe('object names and paths', () => {
  it('strips accents, slashes and traversal from the stored name', () => {
    expect(safeObjectName('Bài đọc số 1.pdf')).toBe('Bai-doc-so-1.pdf');
    expect(safeObjectName('../../etc/passwd.pdf')).toBe('etc-passwd.pdf');
    expect(safeObjectName('漢字.docx')).toBe('file.docx');
    expect(extensionOf('noext')).toBe('');
  });

  it('builds and recognises the path issued for a material', () => {
    const p = materialObjectPath(ID, 'Bài 1.pdf');
    expect(p).toBe(`${ID}/Bai-1.pdf`);
    expect(isPathOf(ID, p)).toBe(true);
    expect(isPathOf(ID, `${ID}/../x.pdf`)).toBe(false);
    expect(isPathOf(ID, `${ID.replace('0f', '1f')}/Bai-1.pdf`)).toBe(false);
    expect(isPathOf(ID, `${ID}/a/b.pdf`)).toBe(false);
  });
});

describe('display helpers', () => {
  it('formats sizes and link hosts', () => {
    expect(formatBytes(850 * 1024)).toBe('850 KB');
    expect(formatBytes(1.25 * 1024 * 1024)).toBe('1,3 MB');
    expect(formatBytes(15 * 1024 * 1024)).toBe('15 MB');
    expect(linkHost('https://www.youtube.com/watch?v=x')).toBe('youtube.com');
    expect(linkHost('not a url')).toBe('not a url');
  });
});
