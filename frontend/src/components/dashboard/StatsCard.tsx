import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type StatsVariant = 'primary' | 'gold' | 'success' | 'info';

interface StatsCardProps {
  icon: ReactNode;
  value: number | string;
  label: string;
  variant?: StatsVariant;
  className?: string;
}

const variantClasses: Record<StatsVariant, { bg: string; text: string }> = {
  primary: { bg: 'bg-[var(--primary-light)]', text: 'text-[var(--primary)]' },
  gold: { bg: 'bg-amber-50', text: 'text-amber-700' },
  success: { bg: 'bg-emerald-50', text: 'text-emerald-700' },
  info: { bg: 'bg-blue-50', text: 'text-blue-700' },
};

/** Kartu stat ringkas (ikon + angka + label). Dipakai di header dashboard. */
export default function StatsCard({
  icon,
  value,
  label,
  variant = 'primary',
  className,
}: StatsCardProps) {
  const v = variantClasses[variant];
  return (
    <div
      className={cn(
        'flex items-center gap-4 p-5 rounded-xl bg-white border border-[var(--border-subtle)]',
        'shadow-[var(--shadow-sm)] transition-all duration-200',
        'hover:shadow-[var(--shadow-md)] hover:-translate-y-0.5',
        className,
      )}
    >
      <div
        className={cn(
          'w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0',
          v.bg,
          v.text,
        )}
      >
        {icon}
      </div>
      <div>
        <p className="text-2xl font-bold text-[var(--text-primary)] leading-none">{value}</p>
        <p className="text-xs text-[var(--text-muted)] mt-1 font-medium">{label}</p>
      </div>
    </div>
  );
}
