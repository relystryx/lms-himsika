'use client';

import { useEffect, useRef, useState, type ElementType, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface RevealProps {
  children: ReactNode;
  /** Jeda sebelum animasi mulai (ms) — berguna untuk efek bertahap antar kartu. */
  delay?: number;
  /** Tag pembungkus. Default <div>. */
  as?: ElementType;
  className?: string;
}

/**
 * Membungkus konten dengan animasi scroll-reveal (fade-in + slide-up) yang
 * dipicu IntersectionObserver saat elemen masuk viewport. Sekali tampil tidak
 * di-reset. Animasi otomatis dinonaktifkan via CSS untuk prefers-reduced-motion.
 */
export default function Reveal({ children, delay = 0, as, className }: RevealProps) {
  const Tag = (as ?? 'div') as ElementType;
  const ref = useRef<HTMLElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    // Fallback aman: bila IntersectionObserver tak tersedia, langsung tampilkan.
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
          }
        }
      },
      { threshold: 0.15, rootMargin: '0px 0px -10% 0px' },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <Tag
      ref={ref}
      className={cn('reveal', visible && 'is-visible', className)}
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
    >
      {children}
    </Tag>
  );
}
