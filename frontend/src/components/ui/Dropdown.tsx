'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface DropdownProps {
  trigger: ReactNode;
  children: ReactNode;
  align?: 'left' | 'right';
  width?: string;
  className?: string;
  /**
   * Pada layar kecil, tampilkan panel sebagai "sheet" yang menempel ke viewport
   * (lebar mengikuti layar dengan margin) agar panel lebar seperti notifikasi
   * tidak terpotong/keluar layar. Mulai breakpoint sm kembali jadi dropdown biasa.
   */
  mobileSheet?: boolean;
}

export default function Dropdown({
  trigger,
  children,
  align = 'right',
  width = 'w-56',
  className,
  mobileSheet = false,
}: DropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Tutup saat klik di luar
  useEffect(() => {
    if (!isOpen) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setIsOpen(false);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    window.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onClick);
      window.removeEventListener('keydown', onEsc);
    };
  }, [isOpen]);

  return (
    <div className={cn('relative', className)} ref={ref}>
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        className="cursor-pointer"
        aria-haspopup="menu"
        aria-expanded={isOpen}
      >
        {trigger}
      </button>

      {isOpen && (
        <div
          role="menu"
          className={cn(
            'z-50 py-1.5 rounded-xl',
            'bg-white border border-[var(--border-subtle)]',
            'shadow-[var(--shadow-lg)] animate-scale-in',
            mobileSheet
              ? cn(
                  // Mobile: sheet menempel viewport, lebar mengikuti layar (anti-overflow)
                  'fixed top-[4.25rem] inset-x-3 max-h-[calc(100vh-5.5rem)] overflow-y-auto origin-top',
                  // sm+: kembali ke dropdown biasa yang ter-anchor ke trigger
                  'sm:absolute sm:top-full sm:inset-x-auto sm:mt-2 sm:max-h-none sm:overflow-visible',
                  align === 'right'
                    ? 'sm:right-0 sm:origin-top-right'
                    : 'sm:left-0 sm:origin-top-left',
                  width.startsWith('w-') ? `sm:${width}` : width,
                )
              : cn(
                  'absolute mt-2',
                  align === 'right' ? 'right-0 origin-top-right' : 'left-0 origin-top-left',
                  width,
                ),
          )}
        >
          <div onClick={() => setIsOpen(false)}>{children}</div>
        </div>
      )}
    </div>
  );
}

interface DropdownItemProps {
  children: ReactNode;
  onClick?: () => void;
  danger?: boolean;
  active?: boolean;
  className?: string;
}

export function DropdownItem({ children, onClick, danger, active, className }: DropdownItemProps) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className={cn(
        'flex items-center gap-2.5 w-full px-3.5 py-2 text-sm font-medium transition-all duration-150 cursor-pointer text-left',
        danger
          ? 'text-red-600 hover:bg-red-50'
          : active
            ? 'bg-[var(--primary-light)] text-[var(--primary)]'
            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]',
        className,
      )}
    >
      {children}
    </button>
  );
}

export function DropdownDivider() {
  return <div className="my-1.5 border-t border-[var(--border-subtle)]" role="separator" />;
}
