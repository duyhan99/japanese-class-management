import { Icon, type IconName } from './icon';

const tones = {
  brand: 'bg-brand-soft text-primary',
  sky: 'bg-avatar-sky-bg text-avatar-sky',
  cream: 'bg-warning-bg text-warning',
  pink: 'bg-avatar-pink-bg text-avatar-pink',
  mint: 'bg-success-bg text-success',
  danger: 'bg-danger-bg text-danger',
} as const;

const tilts = ['-rotate-5', 'rotate-4', '-rotate-3', 'rotate-2'] as const;

/** Icon in a tilted rounded tile with the sticker outline (stat tiles, list cards). */
export function StickerIcon({
  name,
  tone = 'brand',
  tilt = 0,
}: {
  name: IconName;
  tone?: keyof typeof tones;
  tilt?: 0 | 1 | 2 | 3;
}) {
  return (
    <span
      aria-hidden="true"
      className={`grid size-10.5 flex-none place-items-center rounded-control shadow-sticker ${tones[tone]} ${tilts[tilt]}`}
    >
      <Icon name={name} />
    </span>
  );
}
