import Link from 'next/link';

import { Badge } from '@/components/shared/badge';
import { EmptyState } from '@/components/shared/empty-state';
import { Icon } from '@/components/shared/icon';
import { PageHeader } from '@/components/shared/page-header';
import { StickerIcon } from '@/components/shared/sticker-icon';
import { ui } from '@/components/ui/styles';
import { materialMeta } from '@/features/materials/components/material-meta';
import { listMaterials } from '@/features/materials/queries';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';

const m = vi.materials;

/** Teacher: every material (Phase 8b). */
export default async function MaterialsPage() {
  const [, items] = await Promise.all([requireRole('teacher'), listMaterials()]);
  return (
    <>
      <PageHeader
        ja={vi.ja.materials}
        title={m.title}
        intro={m.intro}
        actions={
          <Link href="/t/materials/new" className={ui.btnPrimary}>
            <Icon name="plus" size={18} />
            {m.add}
          </Link>
        }
      />
      {items.length === 0 ? (
        <section className={ui.card}>
          <EmptyState text={m.empty} />
        </section>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((it) => (
            <li key={it.id}>
              <Link
                href={`/t/materials/${it.id}`}
                className={`${ui.cardLink} flex h-full items-start gap-4 p-5`}
              >
                <StickerIcon
                  name={it.kind === 'link' ? 'link' : 'file'}
                  tone={it.isPublished ? 'brand' : 'cream'}
                />
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="font-bold break-words">{it.title}</span>
                  <span className="text-sm break-all text-muted-foreground">
                    {materialMeta(it)}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {it.classes.length ? it.classes.map((c) => c.code).join(', ') : m.noClass}
                  </span>
                  <span>
                    {it.isPublished ? (
                      <Badge tone="success" mark="✓" label={m.published} />
                    ) : (
                      <Badge tone="neutral" mark="○" label={m.draft} />
                    )}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
