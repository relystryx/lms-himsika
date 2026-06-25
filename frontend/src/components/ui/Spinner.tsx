import { cn } from '@/lib/utils';

type SpinnerSize = 'sm' | 'md' | 'lg';

interface SpinnerProps {
  size?: SpinnerSize;
  className?: string;
}

const sizeClasses: Record<SpinnerSize, string> = {
  sm: 'h-4 w-4 border-2',
  md: 'h-8 w-8 border-2',
  lg: 'h-12 w-12 border-[3px]',
};

export default function Spinner({ size = 'md', className }: SpinnerProps) {
  return (
    <div
      role="status"
      aria-label="Memuat"
      className={cn(
        'inline-block animate-spin rounded-full border-[var(--border-default)] border-t-[var(--primary)]',
        sizeClasses[size],
        className,
      )}
    />
  );
}

export function PageLoader({ label = 'Memuat…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <div className="text-center space-y-4">
        <Spinner size="lg" />
        <p className="text-sm text-[var(--text-muted)] animate-pulse">{label}</p>
      </div>
    </div>
  );
}
