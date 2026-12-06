import Link from 'next/link';

import { StudentHeader } from '@/components/shared/student-header';
import { ui } from '@/components/ui/styles';
import { getMyClasses } from '@/features/enrollments/student-queries';
import { avatarSrc } from '@/features/students/logic';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';
import { todayLongDate } from '@/lib/time';

export default async function StudentHomePage() {
  const user = await requireRole('student');
  const active = (await getMyClasses()).filter((c) => c.status === 'active').length;
  const firstName = user.displayName.trim().split(/\s+/).pop() ?? user.displayName;

  return (
    <>
      <StudentHeader
        eyebrow={todayLongDate()}
        title={vi.student.home.greeting(firstName)}
        name={user.displayName}
        avatarSrc={avatarSrc(user.id, user.avatarPath)}
      />
      <section className="flex flex-col gap-2 rounded-[1.25rem] bg-brand p-5">
        <p className="text-[13px] font-semibold tracking-wide text-brand-ink uppercase">
          {vi.student.home.nextSessionTitle}
        </p>
        <p className="text-foreground">{vi.student.home.nextSessionEmpty}</p>
      </section>
      <section className={`${ui.card} flex flex-col gap-3 p-5`}>
        <p>{vi.student.home.myClasses(active)}</p>
        <Link href="/s/classes" className={`${ui.btnSoft} self-start no-underline`}>
          {vi.student.home.seeClasses}
        </Link>
      </section>
    </>
  );
}
