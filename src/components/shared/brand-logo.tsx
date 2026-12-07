import { vi } from '@/lib/i18n/vi';

import haku from '@/assets/brand/haku-cat.png';
import hakuFull from '@/assets/brand/haku-logo.webp';

/**
 * Haku the cat (the owner's logo) on a cream sticker. Decorative next to the
 * brand name, so it has empty alt text. Served from /_next/static (no image
 * optimisation round trip; CSP img-src 'self'). Plain <img>: next/image adds
 * an inline style attribute, which the nonce-based CSP (SEC-09) blocks.
 */
export function BrandLogo({ className = 'size-10' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`grid flex-none place-items-center rounded-full bg-[#f8f5f0] shadow-sticker ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- see the note above */}
      <img
        src={haku.src}
        width={haku.width}
        height={haku.height}
        alt=""
        className="size-[86%] translate-y-[4%]"
      />
    </span>
  );
}

/** The full "Study with Haku" logo (login, change password). */
export function BrandLogoFull({ className = '' }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- CSP: see BrandLogo
    <img
      src={hakuFull.src}
      width={hakuFull.width}
      height={hakuFull.height}
      alt={vi.app.logoAlt}
      fetchPriority="high"
      className={`rounded-[28px] shadow-float ${className}`}
    />
  );
}
