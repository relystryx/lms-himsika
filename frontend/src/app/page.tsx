import type { Metadata } from 'next';
import {
  ClosingSection,
  FeaturesSection,
  Footer,
  HeroSection,
  Navbar,
  ProgramSection,
  StatsSection,
} from '@/components/landing';
import type { LandingStats } from '@/components/landing/StatsSection';
import { ParticleCanvas } from '@/components/ui/ParticleCanvas';

export const metadata: Metadata = {
  title: 'LMS HIMSIKA',
  description:
    'Platform pembelajaran HIMSIKA untuk mahasiswa Sistem Informasi UNSIKA. Akses course, mentoring, dan forum diskusi dalam satu ekosistem.',
};

/** Ambil angka statistik landing. Aman bila backend mati: kembalikan null. */
async function getLandingStats(): Promise<LandingStats | null> {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL;
  if (!baseUrl) return null;
  try {
    const res = await fetch(`${baseUrl}/stats/landing`, { next: { revalidate: 300 } });
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: LandingStats };
    return json.data ?? null;
  } catch {
    return null;
  }
}

export default async function LandingPage() {
  const stats = await getLandingStats();

  return (
    <div className="relative min-h-screen flex flex-col">
      <ParticleCanvas />
      <Navbar />
      <main className="relative z-10 flex-1">
        <HeroSection />
        <StatsSection stats={stats} />
        <FeaturesSection />
        <ProgramSection />
        <ClosingSection />
      </main>
      <Footer />
    </div>
  );
}
