import { cn } from '@/lib/utils';

interface NotificationBadgeProps {
  count?: number;
  className?: string;
}

/** Badge counter kecil di atas-kanan tombol (mis. ikon lonceng). */
export default function NotificationBadge({ count = 0, className }: NotificationBadgeProps) {
  if (count <= 0) return null;
  return (
    <span
      aria-label={`${count} notifikasi belum dibaca`}
      className={cn(
        'absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 flex items-center justify-center',
        'rounded-full bg-[var(--status-error)] text-white text-[10px] font-bold',
        'ring-2 ring-white animate-scale-in',
        className,
      )}
    >
      {count > 99 ? '99+' : count}
    </span>
  );
}
