import Link from 'next/link';
import { HiOutlineArrowRight } from 'react-icons/hi2';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import type { Enrollment } from '@/types';

interface ProgressCardProps {
  enrollment: Enrollment;
  /** Tandai sebagai kartu utama "terakhir dipelajari". */
  featured?: boolean;
}

/** Kartu ringkas progress enrollment student di dashboard. */
export default function ProgressCard({ enrollment, featured = false }: ProgressCardProps) {
  const progress = enrollment.progress?.percentage ?? 0;
  const completed = enrollment.progress?.completed ?? 0;
  const total = enrollment.progress?.total ?? 0;

  const ctaLabel = progress === 0 ? 'Mulai belajar' : progress < 100 ? 'Lanjutkan' : 'Lihat ulang';

  return (
    <div
      className={`relative p-5 rounded-xl border transition-all duration-200 group ${
        featured
          ? 'bg-gradient-to-br from-[var(--primary-light)] to-white border-[var(--primary-muted)] shadow-[var(--shadow-md)]'
          : 'bg-white border-[var(--border-subtle)] shadow-[var(--shadow-sm)] hover:shadow-[var(--shadow-md)] hover:-translate-y-0.5'
      }`}
    >
      {featured && (
        <div className="absolute -top-2.5 left-4">
          <span className="px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-full bg-[var(--primary)] text-white shadow-[var(--shadow-brand)]">
            Terakhir dipelajari
          </span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-semibold text-[var(--text-primary)] truncate group-hover:text-[var(--primary)] transition-colors">
            {enrollment.course.title}
          </h3>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            oleh {enrollment.course.mentor?.name}
          </p>

          <div className="flex items-center gap-3 mt-3">
            <div className="flex-1 h-2 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
              <div
                className="h-full rounded-full bg-[var(--primary)] transition-all duration-700 ease-out"
                style={{ width: `${progress}%` }}
              />
            </div>
            <span className="text-xs font-semibold text-[var(--primary)] whitespace-nowrap">
              {progress}%
            </span>
          </div>

          <div className="flex items-center gap-3 mt-2 text-xs text-[var(--text-muted)]">
            <span>
              {completed}/{total} materi selesai
            </span>
            {progress === 100 && <Badge variant="success">Selesai</Badge>}
          </div>
        </div>

        <div className="flex-shrink-0 sm:mt-1">
          <Link href={`/course/${enrollment.course.id}`}>
            <Button size="sm" variant={featured ? 'primary' : 'outline'}>
              {ctaLabel}
              <HiOutlineArrowRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
