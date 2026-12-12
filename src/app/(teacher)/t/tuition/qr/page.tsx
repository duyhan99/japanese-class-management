import { PageHeader } from '@/components/shared/page-header';
import { ui } from '@/components/ui/styles';
import { QrBody } from '@/features/tuition/components/qr-body';
import { loadTuitionQr } from '@/features/tuition/qr-data';
import { vi } from '@/lib/i18n/vi';

const q = vi.tuition.qr;

/**
 * OD-41: VietQR code for one tuition record (`?id=`), or a test code without
 * amount (no id). Teacher only: she shows it on her phone or sends the image.
 * From the tuition page it opens as a dialog instead (`@modal/(.)tuition/qr`).
 */
export default async function TuitionQrPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string | string[] }>;
}) {
  const data = await loadTuitionQr((await searchParams).id);
  const back = { href: '/t/tuition', label: q.back };

  if (!data.bank) {
    return (
      <>
        <PageHeader ja={vi.ja.tuition} title={q.title} back={back} />
        <p className={`${ui.cardTip} px-5 py-4`}>{q.noBank}</p>
      </>
    );
  }
  return (
    <>
      <PageHeader ja={vi.ja.tuition} title={data.title} intro={data.intro} back={back} />
      <section className={`${ui.card} ${ui.cardBody} items-center`}>
        <QrBody data={data} />
      </section>
    </>
  );
}
