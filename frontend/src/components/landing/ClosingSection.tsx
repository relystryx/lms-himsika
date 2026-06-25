import Image from 'next/image';
import Link from 'next/link';
import { HiOutlineArrowRight, HiOutlineArrowTopRightOnSquare } from 'react-icons/hi2';
import Reveal from './Reveal';

export default function ClosingSection() {
  return (
    <section className="py-24 px-4 sm:px-6 lg:px-8">
      <Reveal className="max-w-5xl mx-auto">
        <div className="relative overflow-hidden rounded-3xl bg-[var(--primary)] shadow-[var(--shadow-lg)] px-8 sm:px-16 py-14 sm:py-20">
          <div
            className="absolute top-0 right-0 w-96 h-96 rounded-full opacity-[0.12] blur-3xl"
            style={{ background: '#60A5FA', transform: 'translate(30%, -40%)' }}
            aria-hidden
          />
          <div
            className="absolute bottom-0 left-0 w-72 h-72 rounded-full opacity-[0.08] blur-3xl"
            style={{ background: '#F59E0B', transform: 'translate(-30%, 30%)' }}
            aria-hidden
          />
          <div
            className="absolute inset-0 opacity-[0.04]"
            style={{
              backgroundImage: `radial-gradient(circle, white 1px, transparent 1px)`,
              backgroundSize: '28px 28px',
            }}
            aria-hidden
          />

          <div className="relative z-10 text-center">
            <div className="flex justify-center mb-6">
              <div className="relative w-16 h-16">
                <Image src="/logo.webp" alt="Logo HIMSIKA" fill className="object-contain" />
              </div>
            </div>

            <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4 leading-tight">
              Tentang LMS HIMSIKA
            </h2>

            <p className="text-white/75 text-base sm:text-lg leading-relaxed max-w-2xl mx-auto mb-10">
              HIMSIKA adalah himpunan mahasiswa Sistem Informasi Universitas Singaperbangsa
              Karawang. LMS HIMSIKA jadi rumah belajar bersama mahasiswa aktif dan alumni untuk
              berbagi materi, berdiskusi, dan tumbuh dalam satu ekosistem yang terstruktur.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                href="/login"
                className="inline-flex items-center gap-2 px-8 py-3.5 rounded-xl text-sm font-semibold bg-white text-[var(--primary)] hover:bg-[var(--primary-light)] transition-all duration-200 shadow-[var(--shadow-md)] hover:-translate-y-0.5"
              >
                Mulai belajar
                <HiOutlineArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="https://himsika.unsika.ac.id"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-8 py-3.5 rounded-xl text-sm font-semibold bg-white/10 text-white border border-white/20 hover:bg-white/20 transition-all duration-200 hover:-translate-y-0.5"
              >
                Tentang HIMSIKA
                <HiOutlineArrowTopRightOnSquare className="w-4 h-4" />
              </a>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
