'use client';

import { useEffect, useRef, useState } from 'react';

interface CountUpProps {
  /** Nilai akhir yang dianimasikan dari 0. */
  target: number;
  /** Durasi animasi (ms). */
  duration?: number;
  /** Teks setelah angka, mis. "+". */
  suffix?: string;
}

/**
 * Angka yang menghitung naik dari 0 ke target saat masuk viewport.
 * Memakai requestAnimationFrame dengan easing ease-out. Menghormati
 * prefers-reduced-motion: langsung menampilkan nilai akhir.
 */
export default function CountUp({ target, duration = 1800, suffix = '' }: CountUpProps) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const [value, setValue] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || typeof IntersectionObserver === 'undefined') {
      setValue(target);
      return;
    }

    let frame = 0;
    let start = 0;

    const run = () => {
      const step = (now: number) => {
        if (!start) start = now;
        const progress = Math.min((now - start) / duration, 1);
        // ease-out cubic
        const eased = 1 - Math.pow(1 - progress, 3);
        setValue(Math.round(eased * target));
        if (progress < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            run();
            observer.disconnect();
          }
        }
      },
      { threshold: 0.4 },
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [target, duration]);

  return (
    <span ref={ref}>
      {value}
      {suffix}
    </span>
  );
}
