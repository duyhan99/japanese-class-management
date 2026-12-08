'use client';

import type { RefObject } from 'react';

import { Field } from '@/components/shared/field';
import { ui } from '@/components/ui/styles';
import { MATERIAL_ACCEPT } from '@/features/materials/logic';
import { vi } from '@/lib/i18n/vi';

const t = vi.assignments.attachments;

/** File picker (no name: files are uploaded by the browser) and links, one per line. */
export function AttachmentFields({
  fileRef,
  errors,
  defaultLinks,
}: {
  fileRef: RefObject<HTMLInputElement | null>;
  errors: { files?: string; links?: string };
  defaultLinks?: string;
}) {
  return (
    <>
      <Field name="attachmentFiles" label={t.files} hint={t.filesHint} error={errors.files}>
        {(a) => (
          <input
            {...a}
            ref={fileRef}
            name={undefined}
            type="file"
            multiple
            accept={MATERIAL_ACCEPT}
            className={`${ui.input} h-auto py-2.5`}
          />
        )}
      </Field>
      <Field name="links" label={t.links} hint={t.linksHint} error={errors.links}>
        {(a) => (
          <textarea
            {...a}
            rows={2}
            defaultValue={defaultLinks}
            placeholder="https://"
            className={`${ui.input} h-auto py-2.5`}
          />
        )}
      </Field>
    </>
  );
}
