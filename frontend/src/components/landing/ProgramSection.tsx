'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { HiOutlineArrowRight, HiOutlineSquares2X2 } from 'react-icons/hi2';
import { apiClient } from '@/lib/api';
import { cn, getImageUrl } from '@/lib/utils';
import type { ApiResponse, Program } from '@/types';
import Reveal from './Reveal';

type FilterKey = 'Program Edukasi' | 'Program IT Eksternal' | 'Perlombaan IT';

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'Program Edukasi', label: 'Program edukasi' },
  { key: 'Program IT Eksternal', label: 'Program IT eksternal' },
  { key: 'Perlombaan IT', label: 'Perlombaan IT' },
];

/** Grid program HIMSIKA dengan filter kategori. */
export default function ProgramSection() {
  const [active, setActive] = useState<FilterKey>('Program Edukasi');
  const [programs, setPrograms] = useState<Program[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient<ApiResponse<Program[]>>('/programs')
      .then((res) => setPrograms(res.data ?? []))
      .catch(() => setPrograms([]))
      .finally(() => setLoading(false));
  }, []);

  const filtered = programs.filter((p) => p.category === active && p.status === 'ACTIVE');

  return (
    <section id="program" className="py-24 px-4 sm:px-6 lg:px-8 overflow-hidden">
      <div className="max-w-6xl mx-auto">
        <Reveal className="text-center mb-12 max-w-2xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--primary-light)] text-[var(--primary)] text-xs font-semibold mb-4">
            Program lainnya
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold text-[var(--text-primary)] mb-4 leading-tight">
            Program <span className="gradient-text">pengembangan</span>
          </h2>
          <p className="text-[var(--text-secondary)] leading-relaxed">
            Telusuri kegiatan dan program referensi untuk mengasah kompetensi di luar kurikulum
            kampus.
          </p>
        </Reveal>

        <div className="flex flex-wrap justify-center gap-2.5 mb-12" role="tablist">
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

        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[0, 1, 2].map((i) => (
              <div key={i} className="surface-card bg-white overflow-hidden">
                <div className="aspect-video skeleton" />
                <div className="p-6 space-y-3">
                  <div className="h-4 w-20 skeleton" />
                  <div className="h-5 w-3/4 skeleton" />
                  <div className="h-4 w-full skeleton" />
                  <div className="h-4 w-2/3 skeleton" />
                </div>
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 px-8 bg-white rounded-[var(--radius-lg)] border border-dashed border-[var(--border-subtle)] max-w-md mx-auto">
            <HiOutlineSquares2X2 className="w-12 h-12 text-slate-200 mx-auto mb-4" aria-hidden />
            <p className="text-[var(--text-muted)] font-medium">
              Belum ada program di kategori ini.
            </p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 stagger-children">
            {filtered.map((program) => (
              <article
                key={program.id}
                className="surface-card bg-white overflow-hidden flex flex-col group"
              >
                <div className="relative aspect-video bg-[var(--bg-elevated)] flex items-center justify-center overflow-hidden">
                  {program.thumbnail ? (
                    <Image
                      src={getImageUrl(program.thumbnail) ?? ''}
                      alt={program.title}
                      fill
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                      sizes="(max-width: 640px) 90vw, (max-width: 1024px) 45vw, 360px"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-2 opacity-20">
                      <HiOutlineSquares2X2
                        className="w-12 h-12 text-[var(--primary)]"
                        aria-hidden
                      />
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
                    {program.description}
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
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
