'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { HiOutlineTrophy } from 'react-icons/hi2';
import Avatar from '@/components/ui/Avatar';
import Badge, { type BadgeVariant } from '@/components/ui/Badge';
import EmptyState from '@/components/ui/EmptyState';
import { PageLoader } from '@/components/ui/Spinner';
import { apiClient } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cn, formatDateID } from '@/lib/utils';
import type { ApiResponse, Certificate, CertificateStatus } from '@/types';

type FilterKey = 'ALL' | CertificateStatus;

const TABS: { key: FilterKey; label: string }[] = [
  { key: 'ALL', label: 'Semua' },
  { key: 'PENDING', label: 'Pending' },
  { key: 'SENT', label: 'Terkirim' },
];

const STATUS_META: Record<CertificateStatus, { variant: BadgeVariant; label: string }> = {
  PENDING: { variant: 'default', label: 'Pending' },
  SENT: { variant: 'success', label: 'Terkirim' },
};

export default function AdminCertificatesPage() {
  const { token } = useAuth();
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState<FilterKey>('ALL');

  useEffect(() => {
    if (!token) return;
    setIsLoading(true);
    apiClient<ApiResponse<Certificate[]>>(`/certificates/admin/all?status=${filter}`, { token })
      .then((res) => setCertificates(res.data ?? []))
      .catch(() => setCertificates([]))
      .finally(() => setIsLoading(false));
  }, [token, filter]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">Sertifikat</h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1">
          Kelola pengajuan dan pengiriman sertifikat student yang sudah menyelesaikan course.
        </p>
      </div>

      <div className="flex gap-1 p-1 bg-slate-100 rounded-lg w-fit">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={cn(
              'px-4 py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer',
              filter === tab.key
                ? 'bg-white text-[var(--text-primary)] shadow-sm'
                : 'text-slate-500 hover:text-slate-700',
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <PageLoader />
      ) : certificates.length === 0 ? (
        <EmptyState
          icon={<HiOutlineTrophy className="w-8 h-8" />}
          title="Belum ada pengajuan sertifikat"
          description="Pengajuan akan muncul di sini ketika student menyelesaikan course."
        />
      ) : (
        <>
          {/* Tabel desktop */}
          <div className="hidden md:block border border-slate-200 rounded-xl overflow-hidden bg-white">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <Th>Student</Th>
                  <Th>Course</Th>
                  <Th>Tanggal</Th>
                  <Th>Status</Th>
                  <Th align="right">Aksi</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {certificates.map((cert) => (
                  <tr key={cert.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={cert.user?.name || ''} src={cert.user?.avatarUrl} size="sm" />
                        <div>
                          <p className="font-medium text-[var(--text-primary)]">
                            {cert.user?.name}
                          </p>
                          <p className="text-xs text-slate-400">{cert.user?.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <p className="text-[var(--text-primary)]">{cert.course?.title}</p>
                      <p className="text-xs text-slate-400">Mentor: {cert.course?.mentor?.name}</p>
                    </td>
                    <td className="px-5 py-3 text-slate-500">{formatDateID(cert.issuedAt)}</td>
                    <td className="px-5 py-3">
                      <Badge variant={STATUS_META[cert.status].variant}>
                        {STATUS_META[cert.status].label}
                      </Badge>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <Link
                        href={`/dashboard/admin/certificates/${cert.id}`}
                        className="text-xs font-semibold text-[var(--primary)] hover:underline"
                      >
                        Lihat detail
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Card mobile */}
          <div className="md:hidden space-y-3">
            {certificates.map((cert) => (
              <Link
                key={cert.id}
                href={`/dashboard/admin/certificates/${cert.id}`}
                className="block bg-white rounded-xl border border-slate-200 p-4 space-y-2 hover:shadow-[var(--shadow-md)] transition-shadow"
              >
                <div className="flex items-center gap-3">
                  <Avatar name={cert.user?.name || ''} src={cert.user?.avatarUrl} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                      {cert.user?.name}
                    </p>
                    <p className="text-xs text-slate-400 truncate">{cert.user?.email}</p>
                  </div>
                  <Badge variant={STATUS_META[cert.status].variant}>
                    {STATUS_META[cert.status].label}
                  </Badge>
                </div>
                <p className="text-sm text-[var(--text-primary)]">{cert.course?.title}</p>
                <p className="text-xs text-slate-400">{formatDateID(cert.issuedAt)}</p>
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function Th({ children, align = 'left' }: { children: React.ReactNode; align?: 'left' | 'right' }) {
  return (
    <th
      className={cn(
        'px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider',
        align === 'right' ? 'text-right' : 'text-left',
      )}
    >
      {children}
    </th>
  );
}
