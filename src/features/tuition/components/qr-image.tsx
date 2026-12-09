'use client';

import { useState, useSyncExternalStore } from 'react';

import { ui } from '@/components/ui/styles';
import { vi } from '@/lib/i18n/vi';

const q = vi.tuition.qr;
const noSubscribe = () => () => {};
const canShareNow = () => typeof navigator.share === 'function';
const canShareOnServer = () => false;
const QUIET = 4; // modules of white border, as the QR standard asks

/** SVG path of the dark modules, one unit per module, offset by the quiet zone. */
function pathOf(rows: string[]): string {
  let d = '';
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] === '1') d += `M${x + QUIET} ${y + QUIET}h1v1h-1z`;
    }
  });
  return d;
}

/** PNG of the QR with caption lines under it, for saving or sending by Zalo. */
async function toPng(rows: string[], caption: string[]): Promise<Blob | null> {
  const unit = 10;
  const size = (rows.length + QUIET * 2) * unit;
  const lineH = 34;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size + caption.length * lineH + 20;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#000000';
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] === '1') ctx.fillRect((x + QUIET) * unit, (y + QUIET) * unit, unit, unit);
    }
  });
  ctx.textAlign = 'center';
  ctx.font = '600 24px system-ui, sans-serif';
  caption.forEach((line, i) => ctx.fillText(line, size / 2, size + i * lineH + 10, size - 20));
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}

export function QrImage({
  rows,
  alt,
  caption,
  fileName,
}: {
  rows: string[];
  alt: string;
  caption: string[];
  fileName: string;
}) {
  const [failed, setFailed] = useState(false);
  const canShare = useSyncExternalStore(noSubscribe, canShareNow, canShareOnServer);
  const n = rows.length + QUIET * 2;

  async function save(share: boolean) {
    setFailed(false);
    const blob = await toPng(rows, caption);
    if (!blob) return setFailed(true);
    const file = new File([blob], fileName, { type: 'image/png' });
    if (share && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
      } catch {
        // The teacher closed the share sheet: nothing to do.
      }
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <svg
        role="img"
        aria-label={alt}
        viewBox={`0 0 ${n} ${n}`}
        shapeRendering="crispEdges"
        className="w-full max-w-80 rounded-control bg-white"
      >
        <rect width={n} height={n} fill="#ffffff" />
        <path d={pathOf(rows)} fill="#000000" />
      </svg>
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" onClick={() => void save(false)} className={ui.btnSecondary}>
          {q.save}
        </button>
        {canShare ? (
          <button type="button" onClick={() => void save(true)} className={ui.btnSoft}>
            {q.share}
          </button>
        ) : null}
      </div>
      {failed ? <p className={ui.alertError}>{q.saveFailed}</p> : null}
    </div>
  );
}
