'use client';

import Link from 'next/link';
import { HiOutlineArrowRight, HiOutlineChevronDown } from 'react-icons/hi2';

export default function HeroSection() {
  const handleScrollToProgram = () => {
    document.getElementById('program')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section className="relative min-h-screen flex items-center justify-center overflow-hidden">
      {/* ── Lapisan 1: gradient atmosferik — cahaya yang menyebar dari beberapa titik ── */}
      <div
        className="absolute inset-0 pointer-events-none"
        aria-hidden
        style={{
          background: `
            radial-gradient(ellipse 80% 60% at 20% 8%, rgba(219, 234, 254, 0.9) 0%, transparent 60%),
            radial-gradient(ellipse 60% 50% at 85% 88%, rgba(224, 231, 255, 0.65) 0%, transparent 55%),
            radial-gradient(ellipse 55% 45% at 55% 45%, rgba(239, 246, 251, 0.55) 0%, transparent 70%)
          `,
        }}
      />

      {/* ── Lapisan 2: orb mengambang (efek "nafas") ── */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden>
        <div
          className="absolute -top-[8%] -left-[6%] w-[520px] h-[520px] rounded-full animate-float-slow"
          style={{
            background: 'radial-gradient(circle, rgba(30, 58, 138, 0.22) 0%, transparent 70%)',
            filter: 'blur(60px)',
          }}
        />
        <div
          className="absolute bottom-[6%] -right-[10%] w-[620px] h-[620px] rounded-full animate-float-slow-reverse"
          style={{
            background: 'radial-gradient(circle, rgba(99, 102, 241, 0.18) 0%, transparent 70%)',
            filter: 'blur(80px)',
          }}
        />
        <div
          className="absolute top-[38%] left-[58%] w-[320px] h-[320px] rounded-full animate-shimmer-drift"
          style={{
            background: 'radial-gradient(circle, rgba(147, 197, 253, 0.3) 0%, transparent 70%)',
            filter: 'blur(50px)',
          }}
        />
        {/* Aksen gold tipis — identitas cincin logo HIMSIKA */}
        <div
          className="absolute top-[18%] right-[20%] w-[240px] h-[240px] rounded-full animate-float-slow"
          style={{
            background: 'radial-gradient(circle, rgba(180, 83, 9, 0.1) 0%, transparent 70%)',
            filter: 'blur(55px)',
            animationDelay: '4s',
          }}
        />
      </div>

      {/* ── Lapisan 3: dot grid halus untuk tekstur ── */}
      <div
        className="absolute inset-0 pointer-events-none"
        aria-hidden
        style={{
          backgroundImage: `radial-gradient(circle, rgba(30, 58, 138, 0.07) 1px, transparent 1px)`,
          backgroundSize: '32px 32px',
        }}
      />

      <div className="relative w-full max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-20">
        <div className="flex flex-col items-center text-center gap-7 animate-slide-up">
          <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-medium bg-[var(--primary-light)] text-[var(--primary)] border border-[var(--border-subtle)] animate-gentle-pulse">
            <span
              className="w-1.5 h-1.5 rounded-full bg-[var(--primary)] animate-pulse"
              aria-hidden
            />
            Himpunan Mahasiswa Sistem Informasi Universitas Singaperbangsa Karawang
          </span>

          <h1 className="text-4xl sm:text-5xl lg:text-[3.75rem] font-bold leading-[1.1] text-[var(--text-primary)] tracking-tight">
            Kembangkan potensi,
            <br />
            <span className="gradient-text">ciptakan prestasi</span>
          </h1>

          <p className="text-lg text-[var(--text-secondary)] leading-relaxed max-w-2xl">
            Platform pembelajaran mahasiswa Sistem Informasi Universitas Singaperbangsa Karawang
            untuk belajar bersama mentor, mengerjakan submission, dan berdiskusi di forum.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Link
              href="/login"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl text-sm font-semibold bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)] transition-all duration-200 shadow-[var(--shadow-brand)] hover:shadow-lg hover:-translate-y-0.5"
            >
              Mulai belajar
              <HiOutlineArrowRight className="w-4 h-4" />
            </Link>
            <button
              type="button"
              onClick={handleScrollToProgram}
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl text-sm font-medium border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--primary)] hover:border-[var(--border-hover)] hover:bg-white hover:shadow-[var(--shadow-sm)] transition-all duration-200"
            >
              Lihat program
              <HiOutlineChevronDown className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 animate-bounce opacity-40">
        <span className="text-[10px] text-[var(--text-muted)] uppercase tracking-widest">
          Scroll
        </span>
        <HiOutlineChevronDown className="w-4 h-4 text-[var(--text-muted)]" />
      </div>
    </section>
  );
}
