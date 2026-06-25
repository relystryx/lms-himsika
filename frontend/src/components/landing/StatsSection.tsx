import { HiOutlineAcademicCap, HiOutlineBookOpen, HiOutlineUserGroup } from 'react-icons/hi2';
import CountUp from './CountUp';
import Reveal from './Reveal';

export interface LandingStats {
  activeCourses: number;
  activeStudents: number;
  activeMentors: number;
}

/**
 * Section statistik landing. Angka diambil dari backend (lihat page.tsx).
 * Bila data tidak tersedia, section disembunyikan agar landing tetap rapi.
 */
export default function StatsSection({ stats }: { stats: LandingStats | null }) {
  if (!stats) return null;

  const items = [
    {
      value: stats.activeCourses,
      label: 'Course aktif',
      description: 'Materi siap dipelajari',
      icon: <HiOutlineBookOpen className="w-7 h-7" aria-hidden />,
    },
    {
      value: stats.activeStudents,
      label: 'Mahasiswa aktif',
      description: 'Belajar bersama di Study Club',
      icon: <HiOutlineUserGroup className="w-7 h-7" aria-hidden />,
    },
    {
      value: stats.activeMentors,
      label: 'Mentor aktif',
      description: 'Mendampingi proses belajar',
      icon: <HiOutlineAcademicCap className="w-7 h-7" aria-hidden />,
    },
  ];

  return (
    <section className="relative py-20 px-4 sm:px-6 lg:px-8 overflow-hidden">
      {/* Latar atmosferik — gradasi cahaya biru-indigo agar tidak terasa flat */}
      <div
        className="absolute inset-0 pointer-events-none"
        aria-hidden
        style={{
          background: `
            radial-gradient(ellipse 70% 60% at 15% 20%, rgba(219, 234, 254, 0.7) 0%, transparent 60%),
            radial-gradient(ellipse 60% 55% at 85% 85%, rgba(224, 231, 255, 0.55) 0%, transparent 55%)
          `,
        }}
      />
      <div
        className="absolute -bottom-24 left-1/3 w-[420px] h-[420px] rounded-full pointer-events-none animate-float-slow-reverse"
        aria-hidden
        style={{
          background: 'radial-gradient(circle, rgba(99, 102, 241, 0.14) 0%, transparent 70%)',
          filter: 'blur(70px)',
        }}
      />
      <div className="relative z-10 max-w-5xl mx-auto">
        <Reveal className="text-center max-w-2xl mx-auto mb-12">
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--primary)] mb-2.5">
            HIMSIKA dalam angka
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)] tracking-tight">
            Ekosistem belajar yang terus bertumbuh
          </h2>
        </Reveal>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          {items.map((item, i) => (
            <Reveal
              key={item.label}
              delay={i * 120}
              className="surface-card bg-white p-8 text-center flex flex-col items-center"
            >
              <div className="w-14 h-14 rounded-2xl mb-5 flex items-center justify-center bg-[var(--primary-light)] text-[var(--primary)]">
                {item.icon}
              </div>
              <div className="text-4xl sm:text-5xl font-bold gradient-text leading-none">
                <CountUp target={item.value} />
              </div>
              <div className="text-base font-semibold text-[var(--text-primary)] mt-3.5 mb-1">
                {item.label}
              </div>
              <div className="text-sm text-[var(--text-muted)]">{item.description}</div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
