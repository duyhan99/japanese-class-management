import { notFound } from 'next/navigation';
import { z } from 'zod';

import { Icon } from '@/components/shared/icon';
import { PageHeader } from '@/components/shared/page-header';
import { ui } from '@/components/ui/styles';
import {
  MaterialDeleteForm,
  MaterialPublishForm,
} from '@/features/materials/components/material-admin-forms';
import { MaterialForm } from '@/features/materials/components/material-form';
import { materialMeta } from '@/features/materials/components/material-meta';
import { getMaterial, shareableClasses } from '@/features/materials/queries';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';

const m = vi.materials;

export default async function MaterialPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [, material, classes] = await Promise.all([
    requireRole('teacher'),
    getMaterial(id),
    shareableClasses(),
  ]);
  if (!material) notFound();
  // An archived class it was shared with stays listed so the share is not lost on save.
  const options = [
    ...classes,
    ...material.classes.filter((c) => !classes.some((o) => o.id === c.id)),
  ];
  const href = material.kind === 'link' ? material.url : `/api/materials/${material.id}`;
  return (
    <>
      <PageHeader
        ja={vi.ja.materials}
        title={material.title}
        intro={materialMeta(material)}
        back={{ href: '/t/materials', label: m.back }}
        actions={
          href ? (
            <a href={href} target="_blank" rel="noopener noreferrer" className={ui.btnSecondary}>
              <Icon name={material.kind === 'link' ? 'chevronRight' : 'download'} size={18} />
              {material.kind === 'link' ? m.openLink : m.download}
            </a>
          ) : null
        }
      />
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr] lg:items-start">
        <section className={`${ui.card} ${ui.cardBody}`}>
          <MaterialForm
            classes={options}
            material={{
              id: material.id,
              title: material.title,
              description: material.description,
              classIds: material.classes.map((c) => c.id),
            }}
          />
        </section>
        <div className="flex flex-col gap-6">
          <section className={`${ui.card} ${ui.cardBody}`}>
            <MaterialPublishForm materialId={material.id} published={material.isPublished} />
          </section>
          <section className={`${ui.card} ${ui.cardBody}`}>
            <h2 className={ui.cardTitle}>{m.remove.heading}</h2>
            <MaterialDeleteForm materialId={material.id} />
          </section>
        </div>
      </div>
    </>
  );
}
