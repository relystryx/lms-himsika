import type { Metadata } from 'next';
import Link from 'next/link';
import { ContactForm, Footer, Navbar, Reveal } from '@/components/landing';
import { ParticleCanvas } from '@/components/ui/ParticleCanvas';

export const metadata: Metadata = {
  title: 'Kontak',
  description:
    'Hubungi HIMSIKA jika kamu punya pertanyaan, masukan, atau ide kerja sama seputar LMS HIMSIKA.',
};

export default function ContactPage() {
  return (
    <div className="relative min-h-screen flex flex-col">
      <ParticleCanvas />
      <Navbar />

      <main className="relative z-10 flex-1 pt-24 pb-20">
        <div className="relative overflow-hidden border-b border-[var(--border-subtle)] py-16 px-4 sm:px-6 lg:px-8">
          {/* Latar atmosferik — selaras dengan hero landing, skala lebih kecil */}
          <div
            className="absolute inset-0 pointer-events-none"
            aria-hidden
            style={{
              background: `
                radial-gradient(ellipse 70% 80% at 25% 15%, rgba(219, 234, 254, 0.8) 0%, transparent 60%),
                radial-gradient(ellipse 55% 65% at 80% 90%, rgba(224, 231, 255, 0.55) 0%, transparent 55%)
              `,
            }}
          />
          <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden>
            <div
              className="absolute -top-20 -right-12 w-[440px] h-[440px] rounded-full animate-float-slow"
              style={{
                background: 'radial-gradient(circle, rgba(30, 58, 138, 0.18) 0%, transparent 70%)',
                filter: 'blur(70px)',
              }}
            />
            <div
              className="absolute -bottom-24 left-[15%] w-[320px] h-[320px] rounded-full animate-float-slow-reverse"
              style={{
                background: 'radial-gradient(circle, rgba(99, 102, 241, 0.15) 0%, transparent 70%)',
                filter: 'blur(60px)',
              }}
            />
          </div>
          <div
            className="absolute inset-0 pointer-events-none"
            aria-hidden
            style={{
              backgroundImage: `radial-gradient(circle, rgba(30, 58, 138, 0.06) 1px, transparent 1px)`,
              backgroundSize: '32px 32px',
            }}
          />
          <div className="relative max-w-7xl mx-auto">
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-2 text-xs text-[var(--text-muted)] mb-4"
            >
              <Link href="/" className="hover:text-[var(--primary)] transition-colors">
                Beranda
              </Link>
              <span aria-hidden>/</span>
              <span className="text-[var(--text-secondary)]">Kontak</span>
            </nav>

            <h1 className="text-3xl sm:text-4xl font-bold text-[var(--text-primary)] mb-3">
              Kontak <span className="gradient-text">HIMSIKA</span>
            </h1>
            <p className="text-[var(--text-secondary)] leading-relaxed max-w-xl">
              Ada pertanyaan, masukan, atau peluang kerja sama? Kirim pesan dan kami akan membalas
              via email.
            </p>
          </div>
        </div>

        <Reveal className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <ContactForm />
        </Reveal>
      </main>

      <Footer />
    </div>
  );
}
