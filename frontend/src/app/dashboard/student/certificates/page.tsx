'use client';

import { useEffect, useMemo, useState } from 'react';
import { HiOutlineArrowDownTray, HiOutlineTrophy } from 'react-icons/hi2';
import toast from 'react-hot-toast';
import Badge, { type BadgeVariant } from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import EmptyState from '@/components/ui/EmptyState';
import { PageLoader } from '@/components/ui/Spinner';
import { apiClient } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { BACKEND_ORIGIN, formatDateID } from '@/lib/utils';
import type { ApiResponse, Certificate, CertificateStatus, Enrollment } from '@/types';

const STATUS_META: Record<CertificateStatus, { variant: BadgeVariant; label: string }> = {
  PENDING: { variant: 'default', label: 'Menunggu' },
  SENT: { variant: 'success', label: 'Tersedia' },
};

export default function StudentCertificatesPage() {
  const { token } = useAuth();
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [generating, setGenerating] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    Promise.all([
      apiClient<ApiResponse<Certificate[]>>('/certificates/my', { token }),
      apiClient<ApiResponse<Enrollment[]>>('/enrollments/my', { token }),
    ])
      .then(([certRes, enrollRes]) => {
        setCertificates(certRes.data ?? []);
        setEnrollments(enrollRes.data ?? []);
      })
      .catch(() => {
        setCertificates([]);
        setEnrollments([]);
      })
      .finally(() => setIsLoading(false));
  }, [token]);

  const claimableCourses = useMemo(
    () =>
      enrollments.filter(
        (e) =>
          (e.progress?.percentage ?? 0) === 100 &&
          !certificates.some((c) => c.courseId === e.course.id),
      ),
    [enrollments, certificates],
  );

  const handleGenerate = async (courseId: string) => {
    if (!token) return;
    setGenerating(courseId);
    try {
      const res = await apiClient<ApiResponse<Certificate>>(`/certificates/check/${courseId}`, {
        method: 'POST',
        token,
      });
      toast.success('Sertifikat berhasil diajukan ke admin.');
      if (res.data) setCertificates((prev) => [res.data!, ...prev]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengajukan sertifikat.');
    } finally {
      setGenerating(null);
    }
  };

  if (isLoading) return <PageLoader />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">Sertifikat</h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1">
          {certificates.length} sertifikat sudah kamu peroleh.
        </p>
      </div>

      {claimableCourses.length > 0 && (
        <Card padding="lg">
          <h2 className="text-base font-semibold mb-3">Course yang bisa diajukan sertifikat</h2>
          <div className="space-y-2">
            {claimableCourses.map((e) => (
              <div
                key={e.course.id}
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-3 rounded-xl bg-[var(--bg-elevated)]/50"
              >
                <div>
                  <p className="text-sm font-medium text-[var(--text-primary)]">{e.course.title}</p>
                  <p className="text-xs text-emerald-600">100% selesai</p>
                </div>
                <Button
                  size="sm"
                  onClick={() => handleGenerate(e.course.id)}
                  isLoading={generating === e.course.id}
                >
                  <HiOutlineTrophy className="w-4 h-4" />
                  Ajukan sertifikat
                </Button>
              </div>
            ))}
          </div>
        </Card>
      )}

      {certificates.length === 0 && claimableCourses.length === 0 ? (
        <EmptyState
          icon={<HiOutlineTrophy className="w-8 h-8" />}
          title="Belum ada sertifikat"
          description="Selesaikan semua materi di sebuah course untuk dapat mengajukan sertifikat."
        />
      ) : (
        <div className="space-y-3 stagger-children">
          {certificates.map((cert) => {
            const meta = STATUS_META[cert.status];
            return (
              <Card key={cert.id} padding="md">
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-amber-50 to-orange-50 flex items-center justify-center flex-shrink-0 border border-amber-200/60">
                    <HiOutlineTrophy className="w-6 h-6 text-amber-600" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-base font-semibold text-[var(--text-primary)]">
                      {cert.course?.title}
                    </p>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      Mentor: {cert.course?.mentor?.name} · Diajukan {formatDateID(cert.issuedAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <Badge variant={meta.variant}>{meta.label}</Badge>
                    {cert.status === 'SENT' && cert.fileUrl && (
                      <a
                        href={
                          cert.fileUrl.startsWith('http')
                            ? cert.fileUrl
                            : `${BACKEND_ORIGIN}${cert.fileUrl}`
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[var(--primary)] text-white rounded-lg hover:opacity-90 transition-all"
                      >
                        <HiOutlineArrowDownTray className="w-3.5 h-3.5" />
                        Unduh
                      </a>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
