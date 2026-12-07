import { EmptyState } from '@/components/shared/empty-state';
import { Icon } from '@/components/shared/icon';
import { StickerIcon } from '@/components/shared/sticker-icon';
import { StudentHeader } from '@/components/shared/student-header';
import { ui } from '@/components/ui/styles';
import { materialMeta } from '@/features/materials/components/material-meta';
import { getMyMaterials } from '@/features/materials/queries';
import { avatarSrc } from '@/features/students/logic';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';
import { formatDate, todayLongDate } from '@/lib/time';

const t = vi.student.materials;

/** Student "Tài liệu" tab: published materials of their active classes (OD-40). */
export default async function StudentMaterialsPage() {
  const [user, items] = await Promise.all([requireRole('student'), getMyMaterials()]);
  const multipleClasses = new Set(items.flatMap((i) => i.classCodes)).size > 1;
  return (
    <>
      <StudentHeader
        eyebrow={todayLongDate()}
        ja={vi.ja.materials}
        title={t.title}
        name={user.displayName}
        avatarSrc={avatarSrc(user.id, user.avatarPath)}
      />
      <p className="text-sm text-muted-foreground">{t.intro}</p>
      {items.length === 0 ? (
        <section className={ui.card}>
          <EmptyState compact text={t.empty} />
        </section>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 md:items-start">
          {items.map((it) => (
            <li key={it.id} className={`${ui.card} flex flex-col gap-3 p-5`}>
              <div className="flex items-start gap-3">
                <StickerIcon name={it.kind === 'link' ? 'link' : 'file'} tone="brand" />
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <h2 className="font-bold break-words">{it.title}</h2>
                  <p className="text-sm break-all text-muted-foreground">{materialMeta(it)}</p>
                  <p className="text-[13px] text-muted-foreground">
                    {[
                      multipleClasses ? it.classCodes.join(', ') : null,
                      it.publishedAt ? t.sharedOn(formatDate(it.publishedAt)) : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
              </div>
              {it.description ? (
                <p className="text-[15px] break-words whitespace-pre-line">{it.description}</p>
              ) : null}
              <a
                href={it.kind === 'link' ? (it.url ?? '#') : `/api/materials/${it.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className={`${ui.btnSoft} self-start no-underline`}
              >
                <Icon name={it.kind === 'link' ? 'chevronRight' : 'download'} size={18} />
                {it.kind === 'link' ? t.openLink : t.download}
              </a>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
