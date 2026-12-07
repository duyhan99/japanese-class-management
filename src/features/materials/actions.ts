'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { getActiveTeacher } from '@/lib/auth/session';
import { fieldErrors, formText, submittedValues, type FormState } from '@/lib/forms';
import { vi } from '@/lib/i18n/vi';
import { runSafely } from '@/lib/server/safe-action';
import { createClient } from '@/lib/supabase/server';

import { checkMaterialFile, isPathOf, materialObjectPath } from './logic';
import {
  linkSchema,
  MATERIAL_FIELDS,
  materialIdSchema,
  materialInfoSchema,
  prepareUploadSchema,
  uploadedFileSchema,
} from './schemas';

/**
 * Materials (Phase 8b, OD-40). Teacher only (RLS on the tables and on the
 * `materials` bucket). Files go from the browser straight to Storage with a
 * signed upload URL issued here, so large files never pass through the Worker.
 */

const LIST = '/t/materials';
const BUCKET = 'materials';
const generic: FormState = { ok: false, message: vi.common.genericError };
const notAllowed: FormState = { ok: false, message: vi.accounts.actions.notAllowed };
const e = vi.materials.errors;

type Supabase = Awaited<ReturnType<typeof createClient>>;

export type PrepareUploadResult =
  | { ok: true; materialId: string; path: string; token: string; contentType: string }
  | { ok: false; message: string };

const fileErrors = { type: e.fileType, size: e.fileSize, name: e.fileName } as const;

/** Step 1 of a file upload: check the file, then issue a one-time signed upload URL. */
async function prepareMaterialUploadImpl(input: unknown): Promise<PrepareUploadResult> {
  if (!(await getActiveTeacher())) return { ok: false, message: notAllowed.message ?? '' };
  const parsed = prepareUploadSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: e.fileMissing };
  const check = checkMaterialFile(parsed.data);
  if (!check.ok) return { ok: false, message: fileErrors[check.error] };

  const materialId = crypto.randomUUID();
  const path = materialObjectPath(materialId, parsed.data.name);
  const supabase = await createClient();
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUploadUrl(path);
  if (error || !data) return { ok: false, message: e.upload };
  return { ok: true, materialId, path, token: data.token, contentType: check.contentType };
}

function readInfo(formData: FormData) {
  return materialInfoSchema.safeParse({
    title: formText(formData, 'title'),
    description: formText(formData, 'description'),
    classIds: formData.getAll('classIds').filter((v) => typeof v === 'string'),
  });
}

async function shareWith(supabase: Supabase, materialId: string, classIds: string[]) {
  if (classIds.length === 0) return true;
  const { error } = await supabase
    .from('material_classes')
    .insert(classIds.map((class_id) => ({ material_id: materialId, class_id })));
  return !error;
}

/** Step 2: save the material (after the upload, or with a link). */
async function createMaterialImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const values = submittedValues(formData, MATERIAL_FIELDS);
  const info = readInfo(formData);
  const kind = formText(formData, 'kind') === 'link' ? 'link' : 'file';
  const publish = formData.get('publish') === 'on';

  const errors: Record<string, string> = info.success ? {} : fieldErrors(info.error);
  let row: Record<string, unknown> | null = null;
  if (kind === 'link') {
    const url = linkSchema.safeParse(formText(formData, 'url'));
    if (!url.success) errors.url = e.url;
    else row = { kind, url: url.data };
  } else {
    const file = uploadedFileSchema.safeParse({
      materialId: formText(formData, 'materialId'),
      path: formText(formData, 'path'),
      fileName: formText(formData, 'fileName'),
      size: formText(formData, 'size'),
    });
    const check = file.success
      ? checkMaterialFile({ name: file.data.fileName, size: file.data.size })
      : null;
    if (!file.success || !check?.ok || !isPathOf(file.data.materialId, file.data.path)) {
      errors.file = e.fileMissing;
    } else {
      row = {
        id: file.data.materialId,
        kind,
        storage_path: file.data.path,
        file_name: file.data.fileName,
        mime_type: check.contentType,
        size_bytes: file.data.size,
      };
    }
  }
  if (!info.success || !row || Object.keys(errors).length)
    return { ok: false, message: null, fieldErrors: errors, values };

  const supabase = await createClient();
  if (kind === 'file') {
    // The browser uploaded the file itself: make sure it really is there.
    const { data: exists } = await supabase.storage.from(BUCKET).exists(String(row.storage_path));
    if (!exists) return { ok: false, message: null, fieldErrors: { file: e.upload }, values };
  }
  const { data, error } = await supabase
    .from('materials')
    .insert({
      ...row,
      title: info.data.title,
      description: info.data.description,
      is_published: publish,
    })
    .select('id')
    .single();
  if (error || !data) return { ...generic, values };
  const id = (data as { id: string }).id;
  if (!(await shareWith(supabase, id, info.data.classIds)))
    return { ok: false, message: e.classes };
  revalidatePath(LIST, 'layout');
  revalidatePath('/s/materials');
  redirect(`${LIST}/${id}`);
}

/** Title, description and the classes it is shared with. */
async function updateMaterialImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const id = materialIdSchema.safeParse(formData.get('materialId'));
  if (!id.success) return notAllowed;
  const values = submittedValues(formData, MATERIAL_FIELDS);
  const info = readInfo(formData);
  if (!info.success)
    return { ok: false, message: null, fieldErrors: fieldErrors(info.error), values };

  const supabase = await createClient();
  const [updated, current] = await Promise.all([
    supabase
      .from('materials')
      .update({ title: info.data.title, description: info.data.description })
      .eq('id', id.data)
      .select('id'),
    supabase.from('material_classes').select('class_id').eq('material_id', id.data),
  ]);
  if (updated.error || current.error) return { ...generic, values };
  if (!updated.data?.length) return { ok: false, message: e.notFound };

  const before = new Set(((current.data ?? []) as { class_id: string }[]).map((r) => r.class_id));
  const after = new Set(info.data.classIds);
  const removed = [...before].filter((c) => !after.has(c));
  const added = [...after].filter((c) => !before.has(c));
  const [del, ins] = await Promise.all([
    removed.length
      ? supabase
          .from('material_classes')
          .delete()
          .eq('material_id', id.data)
          .in('class_id', removed)
      : Promise.resolve({ error: null }),
    added.length
      ? supabase
          .from('material_classes')
          .insert(added.map((class_id) => ({ material_id: id.data, class_id })))
      : Promise.resolve({ error: null }),
  ]);
  if (del.error || ins.error) return { ok: false, message: e.classes };
  revalidatePath(LIST, 'layout');
  revalidatePath('/s/materials');
  return { ok: true, message: vi.materials.form.saved };
}

const publishSchema = z.object({
  materialId: materialIdSchema,
  publish: z.enum(['true', 'false']).transform((v) => v === 'true'),
});

async function setMaterialPublishedImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const parsed = publishSchema.safeParse({
    materialId: formData.get('materialId'),
    publish: formData.get('publish'),
  });
  if (!parsed.success) return notAllowed;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('materials')
    .update({ is_published: parsed.data.publish })
    .eq('id', parsed.data.materialId)
    .select('id');
  if (error) return generic;
  if (!data?.length) return { ok: false, message: e.notFound };
  revalidatePath(LIST, 'layout');
  revalidatePath('/s/materials');
  const p = vi.materials.publishForm;
  return { ok: true, message: parsed.data.publish ? p.donePublished : p.doneDraft };
}

async function deleteMaterialImpl(formData: FormData): Promise<FormState> {
  if (!(await getActiveTeacher())) return notAllowed;
  const id = materialIdSchema.safeParse(formData.get('materialId'));
  if (!id.success) return notAllowed;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('materials')
    .delete()
    .eq('id', id.data)
    .select('storage_path');
  if (error) return generic;
  const path = (data as { storage_path: string | null }[] | null)?.[0]?.storage_path;
  if (path) {
    // The row is gone, so nobody can reach the file any more; removing it
    // frees space. A failure here only leaves an unreachable object.
    const { error: rmError } = await supabase.storage.from(BUCKET).remove([path]);
    if (rmError) console.warn(`[action:deleteMaterial] file not removed — ${rmError.message}`);
  }
  revalidatePath(LIST, 'layout');
  revalidatePath('/s/materials');
  redirect(LIST);
}

export async function prepareMaterialUpload(input: {
  name: string;
  size: number;
}): Promise<PrepareUploadResult> {
  return runSafely('prepareMaterialUpload', { ok: false, message: e.upload }, () =>
    prepareMaterialUploadImpl(input),
  );
}

export async function createMaterial(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('createMaterial', generic, () => createMaterialImpl(formData));
}

export async function updateMaterial(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('updateMaterial', generic, () => updateMaterialImpl(formData));
}

export async function setMaterialPublished(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  return runSafely('setMaterialPublished', generic, () => setMaterialPublishedImpl(formData));
}

export async function deleteMaterial(_prev: FormState, formData: FormData): Promise<FormState> {
  return runSafely('deleteMaterial', generic, () => deleteMaterialImpl(formData));
}
