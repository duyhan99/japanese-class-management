import { avatarTone, nameInitial, type AvatarTone } from '@/features/students/logic';

const sizes = {
  sm: 'size-10 text-sm',
  md: 'size-11 text-base',
  lg: 'size-20 text-2xl',
  xl: 'size-24 text-3xl',
} as const;

// design.md 2.1: four pairs, picked from the name so each person keeps a colour.
const tones: Record<AvatarTone, string> = {
  sky: 'bg-avatar-sky-bg text-avatar-sky',
  cream: 'bg-warning-bg text-warning',
  pink: 'bg-avatar-pink-bg text-avatar-pink',
  mint: 'bg-success-bg text-success',
};

/** Avatar image (OD-31) or the name's initial, with the white sticker outline. */
export function Avatar({
  name,
  src,
  size = 'md',
}: {
  name: string;
  src: string | null;
  size?: keyof typeof sizes;
}) {
  const box = `${sizes[size]} flex flex-none items-center justify-center overflow-hidden rounded-full shadow-sticker`;
  if (src) {
    return (
      // The image route needs the user's cookies, which next/image's optimizer does not send.
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt="" className={`${box} object-cover`} />
    );
  }
  return (
    <span aria-hidden="true" className={`${box} font-bold ${tones[avatarTone(name)]}`}>
      {nameInitial(name)}
    </span>
  );
}
