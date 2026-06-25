'use client';

import Image from 'next/image';
import { cn, getImageUrl } from '@/lib/utils';

type AvatarSize = 'xs' | 'sm' | 'md' | 'lg';

interface AvatarProps {
  name?: string;
  src?: string | null;
  size?: AvatarSize;
  className?: string;
}

const sizeMap: Record<AvatarSize, { wrapper: string; text: string; px: number }> = {
  xs: { wrapper: 'w-6 h-6', text: 'text-[10px]', px: 24 },
  sm: { wrapper: 'w-8 h-8', text: 'text-xs', px: 32 },
  md: { wrapper: 'w-10 h-10', text: 'text-sm', px: 40 },
  lg: { wrapper: 'w-14 h-14', text: 'text-lg', px: 56 },
};

/** Avatar bulat dengan fallback inisial nama jika src tidak ada/invalid. */
export default function Avatar({ name, src, size = 'md', className }: AvatarProps) {
  const s = sizeMap[size];
  const fullUrl = getImageUrl(src);

  if (fullUrl) {
    return (
      <Image
        src={fullUrl}
        alt={name ? `Avatar ${name}` : 'Avatar'}
        width={s.px}
        height={s.px}
        className={cn('rounded-full object-cover flex-shrink-0', s.wrapper, className)}
      />
    );
  }

  const initials = name
    ? name
        .trim()
        .split(/\s+/)
        .map((w) => w[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : '?';

  return (
    <div
      className={cn(
        'rounded-full flex items-center justify-center flex-shrink-0',
        'bg-[var(--primary)] text-white font-bold shadow-[var(--shadow-sm)]',
        s.wrapper,
        s.text,
        className,
      )}
      title={name}
      aria-label={name ? `Avatar ${name}` : undefined}
    >
      {initials}
    </div>
  );
}
