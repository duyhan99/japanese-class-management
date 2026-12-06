import { nameInitial } from '@/features/students/logic';

const sizes = {
  sm: 'size-9 text-sm',
  md: 'size-11 text-base',
  lg: 'size-20 text-2xl',
} as const;

/** Avatar image (OD-31) or the name's initial on the primary colour. */
export function Avatar({
  name,
  src,
  size = 'md',
}: {
  name: string;
  src: string | null;
  size?: keyof typeof sizes;
}) {
  const box = `${sizes[size]} flex flex-none items-center justify-center overflow-hidden rounded-full`;
  if (src) {
    return (
      // The image route needs the user's cookies, which next/image's optimizer does not send.
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt="" className={`${box} object-cover`} />
    );
  }
  return (
    <span aria-hidden="true" className={`${box} bg-primary font-semibold text-primary-foreground`}>
      {nameInitial(name)}
    </span>
  );
}
