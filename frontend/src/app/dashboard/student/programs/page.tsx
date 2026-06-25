'use client';

import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import { HiOutlineArrowRight, HiOutlineSquares2X2 } from 'react-icons/hi2';
import EmptyState from '@/components/ui/EmptyState';
import { PageLoader } from '@/components/ui/Spinner';
import { apiClient } from '@/lib/api';
import { cn, getImageUrl } from '@/lib/utils';
import type { ApiResponse, Program } from '@/types';

type FilterKey = 'Semua' | 'Program Edukasi' | 'Program IT Eksternal' | 'Perlombaan IT';

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'Semua', label: 'Semua' },
  { key: 'Program Edukasi', label: 'Program edukasi' },
  { key: 'Program IT Eksternal', label: 'Program IT eksternal' },
  { key: 'Perlombaan IT', label: 'Perlombaan IT' },
];

export default function StudentProgramsPage() {
  const [active, setActive] = useState<FilterKey>('Semua');
  const [programs, setPrograms] = useState<Program[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    apiClient<ApiResponse<Program[]>>('/programs')
      .then((res) => setPrograms(res.data ?? []))
      .catch(() => setPrograms([]))
      .finally(() => setIsLoading(false));
  }, []);

  const filtered = useMemo(
    () =>
      programs.filter(
        (p) => p.status === 'ACTIVE' && (active === 'Semua' || p.category === active),
      ),
    [programs, active],
  );

  if (isLoading) return <PageLoader />;

  return (
    <div className="space-y-8 animate-slide-up">
      <div>
        <h1 className="text-2xl sm:text-3xl font-black text-[var(--text-primary)] tracking-tight">
          Program
        </h1>
        <p className="text-[var(--text-secondary)] mt-2 max-w-2xl">
          Telusuri program referensi dan kegiatan pengembangan di luar kurikulum kampus.
        </p>
      </div>

      <div className="flex flex-wrap gap-2" role="tablist">
        {FILTERS.map((f) => {
          const isActive = active === f.key;
          return (
            <button
              key={f.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActive(f.key)}
              className={cn(
                'px-5 py-2 rounded-full text-sm font-semibold transition-all duration-200 border',
                isActive
                  ? 'bg-[var(--primary)] text-white border-[var(--primary)] shadow-[var(--shadow-brand)]'
                  : 'bg-white text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--primary)] hover:text-[var(--primary)]',
              )}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<HiOutlineSquares2X2 className="w-8 h-8" />}
          title="Belum ada program"
          description="Belum ada program aktif di kategori ini."
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((program) => (
            <ProgramCard key={program.id} program={program} />
          ))}
        </div>
      )}
    </div>
  );
}

function ProgramCard({ program }: { program: Program }) {
  const thumbnailUrl = getImageUrl(program.thumbnail);

  return (
    <article className="surface-card bg-white overflow-hidden flex flex-col group">
      <div className="relative aspect-video bg-[var(--bg-elevated)] flex items-center justify-center overflow-hidden">
        {thumbnailUrl ? (
          <Image
            src={thumbnailUrl}
            alt={program.title}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex flex-col items-center gap-2 opacity-20">
            <HiOutlineSquares2X2 className="w-12 h-12 text-[var(--primary)]" aria-hidden />
            <span className="text-[10px] font-bold tracking-widest text-[var(--primary)] uppercase">
              HIMSIKA
            </span>
          </div>
        )}
      </div>

      <div className="p-6 flex flex-col flex-1">
        <div className="inline-flex w-fit items-center px-2 py-0.5 rounded text-[10px] font-semibold mb-3 bg-[var(--primary-muted)] text-[var(--primary)] uppercase tracking-wider">
          {program.category}
        </div>
        <h3 className="text-lg font-bold text-[var(--text-primary)] mb-2 leading-snug line-clamp-2">
          {program.title}
        </h3>
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed line-clamp-3 mb-5">
          {program.description || 'Klik untuk lihat detail program ini.'}
        </p>
        <a
          href={program.link || '#'}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-auto inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--primary)] hover:gap-2.5 transition-all"
        >
          Lihat program
          <HiOutlineArrowRight className="w-4 h-4" />
        </a>
      </div>
    </article>
  );
}
