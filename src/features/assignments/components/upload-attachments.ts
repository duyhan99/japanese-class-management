import { checkMaterialFile } from '@/features/materials/logic';
import { vi } from '@/lib/i18n/vi';
import { createClient } from '@/lib/supabase/client';

import { prepareAttachmentUpload } from '../actions';
import { ATTACHMENT_MAX_COUNT } from '../logic';

const e = vi.assignments.errors;

export type UploadOutcome = { ok: true; json: string } | { ok: false; message: string };

/**
 * Uploads exercise files from the browser straight to the private
 * `assignments` bucket (signed upload URLs issued by the server, OD-40) and
 * returns the JSON the server action expects in the `attachments` field.
 */
export async function uploadAttachments(
  files: File[],
  linkCount: number,
  onProgress: (i: number, n: number) => void,
): Promise<UploadOutcome> {
  if (files.length === 0) return { ok: true, json: '[]' };
  if (files.length + linkCount > ATTACHMENT_MAX_COUNT) return { ok: false, message: e.tooMany };
  for (const f of files) {
    const c = checkMaterialFile({ name: f.name, size: f.size });
    if (!c.ok)
      return {
        ok: false,
        message: c.error === 'type' ? e.fileType : c.error === 'size' ? e.fileSize : e.fileName,
      };
  }
  try {
    const ticket = await prepareAttachmentUpload({
      files: files.map((f) => ({ name: f.name, size: f.size })),
    });
    if (!ticket.ok) return { ok: false, message: ticket.message };
    const storage = createClient().storage.from('assignments');
    const uploaded = [];
    for (const [i, t] of ticket.tickets.entries()) {
      const file = files[i];
      if (!file) return { ok: false, message: e.upload };
      onProgress(i + 1, files.length);
      const { error } = await storage.uploadToSignedUrl(t.path, t.token, file, {
        contentType: t.contentType,
      });
      if (error) return { ok: false, message: e.upload };
      uploaded.push({ id: t.id, path: t.path, fileName: file.name, size: file.size });
    }
    return { ok: true, json: JSON.stringify(uploaded) };
  } catch {
    return { ok: false, message: e.upload };
  }
}

/** Number of non-empty lines (links typed one per line). */
export function countLines(text: string): number {
  return text.split(/\r?\n/).filter((l) => l.trim() !== '').length;
}
