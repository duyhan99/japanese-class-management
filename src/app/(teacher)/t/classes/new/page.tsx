import { Mochi } from '@/components/shared/mochi';
import { PageHeader } from '@/components/shared/page-header';
import { ui } from '@/components/ui/styles';
import { ClassForm } from '@/features/classes/components/class-form';
import { locationOptions } from '@/features/classes/queries';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';

export default async function NewClassPage() {
  const [, locations] = await Promise.all([requireRole('teacher'), locationOptions()]);
  return (
    <>
      <PageHeader
        ja={vi.ja.classes}
        title={vi.classes.newTitle}
        intro={vi.classes.newIntro}
        back={{ href: '/t/classes', label: vi.classes.back }}
      />
      <div className="flex flex-wrap items-start gap-4">
        <section className={`${ui.card} ${ui.cardBody} flex-[3_1_460px]`}>
          <ClassForm locations={locations} />
        </section>
        <aside className={`${ui.cardTip} flex flex-[2_1_280px] items-start gap-4 p-5 md:p-6`}>
          <Mochi className="w-16 flex-none" />
          <p className="text-sm">{vi.classes.newTip}</p>
        </aside>
      </div>
    </>
  );
}
