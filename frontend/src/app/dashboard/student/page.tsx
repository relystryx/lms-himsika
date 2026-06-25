'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  HiOutlineArrowRight,
  HiOutlineBookOpen,
  HiOutlineRocketLaunch,
  HiOutlineTrophy,
} from 'react-icons/hi2';
import toast from 'react-hot-toast';
import Button from '@/components/ui/Button';
import EmptyState from '@/components/ui/EmptyState';
import { PageLoader } from '@/components/ui/Spinner';
import { CertificateCard, ProgressCard, StatsCard } from '@/components/dashboard';
import { apiClient } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { BACKEND_ORIGIN } from '@/lib/utils';
import type { ApiResponse, Certificate, Enrollment } from '@/types';

export default function StudentDashboardPage() {
  const { user, token } = useAuth();
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    Promise.all([
      apiClient<ApiResponse<Enrollment[]>>('/enrollments/my', { token }),
      apiClient<ApiResponse<Certificate[]>>('/certificates/my', { token }),
    ])
      .then(([enrollRes, certRes]) => {
        setEnrollments(enrollRes.data ?? []);
        setCertificates(certRes.data ?? []);
      })
      .catch(() => {
        setEnrollments([]);
        setCertificates([]);
      })
      .finally(() => setIsLoading(false));
  }, [token]);

  const handleDownloadCert = (cert: Certificate) => {
    if (cert.status !== 'SENT' || !cert.fileUrl) {
      toast.error('Sertifikat belum tersedia untuk diunduh.');
      return;
    }
    const url = cert.fileUrl.startsWith('http') ? cert.fileUrl : `${BACKEND_ORIGIN}${cert.fileUrl}`;
    window.open(url, '_blank');
  };

  if (isLoading) return <PageLoader />;

  // Urut: sedang dipelajari (progress tinggi dulu), selesai paling akhir
  const sorted = [...enrollments].sort((a, b) => {
    const pa = a.progress?.percentage ?? 0;
    const pb = b.progress?.percentage ?? 0;
    if (pa === 100 && pb !== 100) return 1;
    if (pa !== 100 && pb === 100) return -1;
    return pb - pa;
  });

  const inProgress = sorted.filter((e) => (e.progress?.percentage ?? 0) < 100);
  const latest = inProgress[0] ?? null;

  return (
    <div className="space-y-8 animate-slide-up">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
          Halo, {user?.name}
        </h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1.5">
          Selamat belajar di LMS HIMSIKA. Lanjutkan progress belajarmu hari ini.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 stagger-children">
        <StatsCard
          icon={<HiOutlineBookOpen className="w-6 h-6" />}
          value={enrollments.length}
          label="Course saya"
          variant="primary"
        />
        <StatsCard
          icon={<HiOutlineTrophy className="w-6 h-6" />}
          value={certificates.length}
          label="Sertifikat"
          variant="gold"
        />
      </div>

      <section>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
          <div>
            <h2 className="text-lg font-bold text-[var(--text-primary)]">Progress belajar</h2>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              {inProgress.length > 0
                ? `Kamu sedang mempelajari ${inProgress.length} course.`
                : 'Belum ada course yang sedang dipelajari.'}
            </p>
          </div>
          <Link href="/dashboard/student/my-courses">
            <Button variant="ghost" size="sm">
              Kelola semua
              <HiOutlineArrowRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </div>

        {enrollments.length === 0 ? (
          <EmptyState
            icon={<HiOutlineRocketLaunch className="w-8 h-8" />}
            title="Belum ada course aktif"
            description="Mulai petualangan belajarmu dari katalog course HIMSIKA."
            action={
              <Link href="/dashboard/student/courses">
                <Button>Jelajah course</Button>
              </Link>
            }
          />
        ) : (
          <div className="space-y-4">
            {latest && (
              <div className="stagger-children">
                <p className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest mb-3">
                  Aktivitas terakhir
                </p>
                <ProgressCard enrollment={latest} featured />
              </div>
            )}

            {inProgress.length > 1 && (
              <div className="grid grid-cols-1 gap-3 stagger-children">
                <p className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest mb-1 mt-2">
                  Sedang dipelajari
                </p>
                {inProgress.slice(1, 3).map((enr) => (
                  <ProgressCard key={enr.id} enrollment={enr} />
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      <section>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
          <div>
            <h2 className="text-lg font-bold text-[var(--text-primary)]">Sertifikat saya</h2>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              {certificates.length > 0
                ? `${certificates.length} sertifikat telah diperoleh.`
                : 'Selesaikan course untuk mendapatkan sertifikat.'}
            </p>
          </div>
          {certificates.length > 0 && (
            <Link href="/dashboard/student/certificates">
              <Button variant="ghost" size="sm">
                Lihat semua
                <HiOutlineArrowRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
          )}
        </div>

        {certificates.length === 0 ? (
          <div className="p-8 rounded-2xl bg-slate-50 border-2 border-dashed border-slate-100 text-center">
            <HiOutlineTrophy className="w-10 h-10 text-slate-300 mx-auto mb-3" aria-hidden />
            <p className="text-sm text-[var(--text-secondary)] font-medium">Belum ada sertifikat</p>
            <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
              Selesaikan seluruh materi dan ujian di sebuah course untuk mendapatkan sertifikat.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 stagger-children">
            {certificates.slice(0, 3).map((cert) => (
              <CertificateCard key={cert.id} certificate={cert} onDownload={handleDownloadCert} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
