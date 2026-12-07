'use client';

import { useActionState } from 'react';

import { FormMessage } from '@/components/shared/form-message';
import { ui } from '@/components/ui/styles';
import { initialFormState } from '@/lib/forms';
import { vi } from '@/lib/i18n/vi';

import { deleteMaterial, setMaterialPublished } from '../actions';

const p = vi.materials.publishForm;
const r = vi.materials.remove;

/** Publish / hide a material (OD-40: students see published materials only). */
export function MaterialPublishForm({
  materialId,
  published,
}: {
  materialId: string;
  published: boolean;
}) {
  const [state, action, pending] = useActionState(setMaterialPublished, initialFormState);
  return (
    <form action={action} className="flex flex-col gap-3">
      <p className="text-muted-foreground">{published ? p.published : p.draft}</p>
      <input type="hidden" name="materialId" value={materialId} />
      <input type="hidden" name="publish" value={published ? 'false' : 'true'} />
      <button
        type="submit"
        disabled={pending}
        className={`${published ? ui.btnSecondary : ui.btnPrimary} self-start`}
      >
        {published ? p.unpublish : p.publish}
      </button>
      <FormMessage state={state} />
    </form>
  );
}

/** Delete a material and its file (asks first). */
export function MaterialDeleteForm({ materialId }: { materialId: string }) {
  const [state, action, pending] = useActionState(deleteMaterial, initialFormState);
  return (
    <form
      action={action}
      onSubmit={(ev) => {
        if (!window.confirm(r.confirm)) ev.preventDefault();
      }}
      className="flex flex-col gap-3"
    >
      <p className="text-muted-foreground">{r.intro}</p>
      <input type="hidden" name="materialId" value={materialId} />
      <button type="submit" disabled={pending} className={`${ui.btnDanger} self-start`}>
        {pending ? r.deleting : r.submit}
      </button>
      <FormMessage state={state} />
    </form>
  );
}
