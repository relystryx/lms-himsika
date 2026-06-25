import {
  HiOutlineBookOpen,
  HiOutlineChatBubbleLeftRight,
  HiOutlineUserGroup,
} from 'react-icons/hi2';
import { cn } from '@/lib/utils';
import Reveal from './Reveal';

const features = [
  {
    icon: <HiOutlineBookOpen className="w-6 h-6" />,
    title: 'Materi yang relevan',
    description:
      'Course disusun oleh pengurus HIMSIKA bersama mentor berpengalaman, mengikuti kebutuhan mahasiswa Sistem Informasi.',
    iconClass: 'bg-[var(--primary-light)] text-[var(--primary)]',
    badgeClass: 'bg-[var(--primary-muted)] text-[var(--primary)]',
    badge: 'Kurikulum terstruktur',
  },
  {
    icon: <HiOutlineUserGroup className="w-6 h-6" />,
    title: 'Mentoring langsung',
    description:
      'Belajar bersama mentor lewat course, kuis, dan submission sebagai bahan latihan sekaligus evaluasi.',
    iconClass: 'bg-[var(--secondary-light)] text-[var(--secondary)]',
    badgeClass: 'bg-red-50 text-[var(--secondary)]',
    badge: 'Mentor terverifikasi',
  },
  {
    icon: <HiOutlineChatBubbleLeftRight className="w-6 h-6" />,
    title: 'Forum diskusi',
    description:
      'Ruang kolaborasi mahasiswa aktif dan alumni untuk berdiskusi, bertanya, serta saling berbagi wawasan.',
    iconClass: 'bg-[var(--accent-gold-light)] text-[var(--accent-gold)]',
    badgeClass: 'bg-amber-50 text-[var(--accent-gold)]',
    badge: 'Komunitas aktif',
  },
];

export default function FeaturesSection() {
  return (
    <section id="features" className="py-24 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto">
        <Reveal className="text-center mb-16 max-w-2xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--primary-light)] text-[var(--primary)] text-xs font-semibold mb-4">
            Fitur platform
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold text-[var(--text-primary)] mb-4 leading-tight">
            Semua yang kamu butuhkan <span className="gradient-text">untuk belajar bareng</span>
          </h2>
          <p className="text-[var(--text-secondary)] leading-relaxed">
            Fitur terintegrasi untuk mendukung pembelajaran yang efektif dan terstruktur.
          </p>
        </Reveal>

        <div className="grid md:grid-cols-3 gap-6">
          {features.map((f, i) => (
            <Reveal
              key={f.title}
              delay={i * 120}
              className="surface-card bg-white p-7 group relative overflow-hidden"
            >
              <div
                className="absolute -top-10 -right-10 w-32 h-32 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-500 blur-2xl"
                style={{ background: 'var(--primary-light)' }}
                aria-hidden
              />

              <div
                className={cn(
                  'relative w-12 h-12 rounded-xl flex items-center justify-center mb-5 transition-transform duration-200 group-hover:scale-110',
                  f.iconClass,
                )}
              >
                {f.icon}
              </div>

              <div
                className={cn(
                  'inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold mb-3',
                  f.badgeClass,
                )}
              >
                {f.badge}
              </div>

              <h3 className="text-lg font-bold text-[var(--text-primary)] mb-2 transition-colors duration-200 group-hover:text-[var(--primary)]">
                {f.title}
              </h3>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                {f.description}
              </p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
