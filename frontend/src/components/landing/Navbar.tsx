'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { cn } from '@/lib/utils';

/** Navbar untuk halaman landing — transparan saat di atas, glass saat di-scroll. */
export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <nav
      className={cn(
        'fixed top-0 left-0 right-0 z-50 transition-all duration-300',
        scrolled
          ? 'bg-white/90 backdrop-blur-md shadow-[var(--shadow-sm)] border-b border-[var(--border-subtle)]'
          : 'bg-transparent',
      )}
      aria-label="Navigasi utama"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5 group" aria-label="Beranda LMS HIMSIKA">
          <div className="relative w-9 h-9 shrink-0">
            <Image
              src="/logo.webp"
              alt="Logo HIMSIKA"
              fill
              className="object-contain group-hover:scale-105 transition-transform duration-200"
              priority
            />
          </div>
          <span className="text-base font-bold text-[var(--primary)]">LMS HIMSIKA</span>
        </Link>

        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg text-sm font-semibold bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)] transition-all duration-200 shadow-[var(--shadow-brand)] hover:shadow-lg hover:-translate-y-px"
        >
          Masuk
        </Link>
      </div>
    </nav>
  );
}
