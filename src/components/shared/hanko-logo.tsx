import { vi } from '@/lib/i18n/vi';

/** The 日 seal (design.md 3.1): torii red, tilted, sticker outline. Decorative. */
export function HankoLogo({ sticker = true }: { sticker?: boolean }) {
  return (
    <span
      lang="ja"
      aria-hidden="true"
      className={`font-jp grid size-9 flex-none -rotate-6 place-items-center rounded-[10px] bg-accent-torii text-xl font-medium text-white ${
        sticker ? 'shadow-sticker' : ''
      }`}
    >
      {vi.ja.logo}
    </span>
  );
}
