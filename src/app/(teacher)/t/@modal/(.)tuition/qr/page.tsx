import { RouteModal } from '@/components/shared/route-modal';
import { ui } from '@/components/ui/styles';
import { QrBody } from '@/features/tuition/components/qr-body';
import { loadTuitionQr } from '@/features/tuition/qr-data';
import { vi } from '@/lib/i18n/vi';

const q = vi.tuition.qr;

// The same QR as /t/tuition/qr, shown as a dialog over the tuition page.
export default async function TuitionQrModal({
  searchParams,
}: {
  searchParams: Promise<{ id?: string | string[] }>;
}) {
  const data = await loadTuitionQr((await searchParams).id);
  if (!data.bank) {
    return (
      <RouteModal title={q.title}>
        <p className={`${ui.cardTip} px-5 py-4`}>{q.noBank}</p>
      </RouteModal>
    );
  }
  return (
    <RouteModal title={data.title} intro={data.intro}>
      <QrBody data={data} />
    </RouteModal>
  );
}
