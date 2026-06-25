'use client';

import { useState, type CSSProperties } from 'react';
import Image from 'next/image';
import { HiOutlineAcademicCap } from 'react-icons/hi2';
import { cn, getImageUrl } from '@/lib/utils';

interface CourseThumbnailProps {
  thumbnailUrl?: string | null;
  title: string;
  className?: string;
  style?: CSSProperties;
  priority?: boolean;
  /** Tampilkan ikon fallback saat tidak ada thumbnail. */
  showFallbackIcon?: boolean;
}

/** Thumbnail course dengan fallback gradient + ikon kalau gambar tidak ada. */
export default function CourseThumbnail({
  thumbnailUrl,
  title,
  className,
  style,
  priority = false,
  showFallbackIcon = true,
}: CourseThumbnailProps) {
  const [hasError, setHasError] = useState(false);
  const src = getImageUrl(thumbnailUrl);

  return (
    <div
      className={cn(
        'relative overflow-hidden flex-shrink-0 flex items-center justify-center',
        'bg-gradient-to-br from-[var(--primary)]/15 via-[var(--primary)]/5 to-[var(--primary-light)]',
        className,
      )}
      style={style}
    >
      {src && !hasError ? (
        <Image
          src={src}
          alt={title}
          fill
          priority={priority}
          sizes="(max-width: 768px) 100vw, 480px"
          className="object-cover group-hover:scale-105 transition-transform duration-300"
          onError={() => setHasError(true)}
        />
      ) : showFallbackIcon ? (
        <HiOutlineAcademicCap className="w-10 h-10 text-[var(--primary)]/40" aria-hidden />
      ) : null}
    </div>
  );
}
