'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  HiOutlineArrowLeft,
  HiOutlineCloudArrowUp,
  HiOutlineDocumentCheck,
  HiOutlineDocumentText,
  HiOutlineTrophy,
} from 'react-icons/hi2';
import toast from 'react-hot-toast';
import Avatar from '@/components/ui/Avatar';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import { PageLoader } from '@/components/ui/Spinner';
import { apiClient, apiUpload } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { BACKEND_ORIGIN, cn, formatDateID } from '@/lib/utils';
import type { ApiResponse, Certificate } from '@/types';

export default function AdminCertificateDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { token } = useAuth();

  const [cert, setCert] = useState<Certificate | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!token || !id) return;
    setIsLoading(true);
    apiClient<ApiResponse<Certificate>>(`/certificates/${id}`, { token })
      .then((res) => setCert(res.data ?? null))
      .catch((err) => toast.error(err instanceof Error ? err.message : 'Gagal memuat sertifikat'))
      .finally(() => setIsLoading(false));
  }, [id, token]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0] ?? null;
    if (selected && !selected.name.toLowerCase().endsWith('.pdf')) {
      toast.error('Format file harus PDF.');
      e.target.value = '';
      setFile(null);
      return;
    }
    setFile(selected);
  };

  const handleSubmit = async () => {
    if (!file || !token) return;
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('certificate', file);
      formData.append('status', 'SENT');
      const res = await apiUpload<ApiResponse<Certificate>>(
        `/certificates/${id}`,
        formData,
        token,
        'PATCH',
      );
      toast.success('Sertifikat berhasil dikirim.');
      if (res.data) setCert(res.data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengirim sertifikat.');
    } finally {
      setSubmitting(false);
    }
  };

  if (isLoading) return <PageLoader />;
  if (!cert) {
    return (
      <div className="text-center py-20 text-slate-500">
        <p>Sertifikat tidak ditemukan.</p>
        <button
          type="button"
          onClick={() => router.back()}
          className="mt-4 text-sm font-semibold text-[var(--primary)] hover:underline cursor-pointer"
        >
          ← Kembali
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <Link
        href="/dashboard/admin/certificates"
        className="flex items-center gap-2 text-sm text-slate-500 hover:text-[var(--primary)] transition-colors w-fit"
      >
        <HiOutlineArrowLeft className="w-4 h-4" />
        Kembali ke daftar sertifikat
      </Link>

      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Detail sertifikat</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Informasi pengajuan dan pengiriman sertifikat student.
          </p>
        </div>
        <Badge variant={cert.status === 'SENT' ? 'success' : 'default'}>
          {cert.status === 'SENT' ? 'Terkirim' : 'Pending'}
        </Badge>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card padding="md" className="space-y-4">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
            <Avatar name={cert.user?.name} src={cert.user?.avatarUrl} size="md" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                {cert.user?.name}
              </p>
              <p className="text-xs text-[var(--text-secondary)] truncate">{cert.user?.email}</p>
            </div>
          </div>

          <div>
            <p className="text-xs text-[var(--text-secondary)] mb-1">Course yang diselesaikan</p>
            <p className="text-sm font-medium text-[var(--text-primary)]">{cert.course?.title}</p>
            <p className="text-xs text-slate-400 mt-1">Mentor: {cert.course?.mentor?.name}</p>
          </div>

          <div>
            <p className="text-xs text-[var(--text-secondary)] mb-1">Tanggal pengajuan</p>
            <p className="text-sm font-medium text-[var(--text-primary)]">
              {formatDateID(cert.issuedAt, {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </p>
          </div>

          {cert.adminNote && (
            <div>
              <p className="text-xs text-[var(--text-secondary)] mb-1">Catatan admin</p>
              <p className="text-sm text-[var(--text-primary)] bg-slate-50 p-3 rounded-lg">
                {cert.adminNote}
              </p>
            </div>
          )}
        </Card>

        <Card padding="md" className="flex flex-col">
          <h3 className="text-base font-semibold text-[var(--text-primary)] mb-4">
            Aksi sertifikat
          </h3>

          {cert.status === 'SENT' ? (
            <div className="flex-1 flex flex-col justify-center text-center py-6">
              <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center mx-auto mb-4">
                <HiOutlineTrophy className="w-8 h-8 text-emerald-600" />
              </div>
              <p className="text-sm font-medium text-emerald-700 mb-2">Sertifikat sudah dikirim</p>
              {cert.fileUrl && (
                <a
                  href={`${BACKEND_ORIGIN}${cert.fileUrl}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-[var(--primary)] bg-[var(--primary-light)] rounded-lg hover:bg-[var(--primary-muted)] transition-colors mx-auto"
                >
                  <HiOutlineDocumentText className="w-4 h-4" />
                  Lihat file sertifikat
                </a>
              )}
            </div>
          ) : (
            <div className="flex-1 flex flex-col justify-center space-y-4">
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf"
                className="hidden"
                onChange={handleFileChange}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={cn(
                  'border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors',
                  file
                    ? 'border-emerald-500 bg-emerald-50'
                    : 'border-slate-300 hover:border-[var(--primary)] hover:bg-slate-50',
                )}
              >
                {file ? (
                  <>
                    <HiOutlineDocumentCheck className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
                    <p className="text-sm font-medium text-emerald-700">{file.name}</p>
                    <p className="text-xs text-emerald-600 mt-1">File siap dikirim</p>
                  </>
                ) : (
                  <>
                    <HiOutlineCloudArrowUp className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                    <p className="text-sm font-medium text-[var(--text-primary)]">
                      Upload sertifikat
                    </p>
                    <p className="text-xs text-[var(--text-secondary)] mt-1">
                      Klik untuk pilih file PDF
                    </p>
                  </>
                )}
              </button>
              <Button fullWidth onClick={handleSubmit} disabled={!file} isLoading={submitting}>
                Kirim sertifikat
              </Button>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
