import { StudentHeader } from '@/components/shared/student-header';
import { avatarSrc } from '@/features/students/logic';
import { requireRole } from '@/lib/auth/session';
import { vi } from '@/lib/i18n/vi';
import { todayLongDate } from '@/lib/time';

export default async function StudentHomePage() {
  const user = await requireRole('student');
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
    </>
  );
}
