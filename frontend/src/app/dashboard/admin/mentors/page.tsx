'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  HiOutlineCheckCircle,
  HiOutlineClock,
  HiOutlineDocumentArrowDown,
  HiOutlineGlobeAlt,
  HiOutlineShieldCheck,
  HiOutlineXCircle,
} from 'react-icons/hi2';
import toast from 'react-hot-toast';
import Avatar from '@/components/ui/Avatar';
import Badge, { type BadgeVariant } from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import EmptyState from '@/components/ui/EmptyState';
import Modal from '@/components/ui/Modal';
import { PageLoader } from '@/components/ui/Spinner';
import { apiClient } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { BACKEND_ORIGIN, cn, formatDateID } from '@/lib/utils';
import type { ApiResponse, MentorApplication } from '@/types';

type TabKey = 'PENDING' | 'APPROVED' | 'REJECTED';

const TAB_META: Record<TabKey, { label: string; icon: React.ReactNode; badge: BadgeVariant }> = {
  PENDING: {
    label: 'Pending',
    icon: <HiOutlineClock className="w-4 h-4" />,
    badge: 'warning',
  },
  APPROVED: {
    label: 'Disetujui',
    icon: <HiOutlineCheckCircle className="w-4 h-4" />,
    badge: 'success',
  },
  REJECTED: {
    label: 'Ditolak',
    icon: <HiOutlineXCircle className="w-4 h-4" />,
    badge: 'error',
  },
};

export default function AdminMentorsPage() {
  const { token } = useAuth();
  const [applications, setApplications] = useState<MentorApplication[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [tab, setTab] = useState<TabKey>('PENDING');

  const [reviewTarget, setReviewTarget] = useState<MentorApplication | null>(null);
  const [reviewAction, setReviewAction] = useState<'APPROVED' | 'REJECTED'>('APPROVED');
  const [adminNote, setAdminNote] = useState('');
  const [reviewing, setReviewing] = useState(false);

  const fetchApplications = useCallback(async () => {
    if (!token) return;
    try {
      const res = await apiClient<ApiResponse<MentorApplication[]>>('/users/mentor-applications', {
        token,
      });
      setApplications(res.data ?? []);
    } catch {
      toast.error('Gagal memuat pengajuan mentor.');
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchApplications();
  }, [fetchApplications]);

  const filtered = useMemo(() => applications.filter((a) => a.status === tab), [applications, tab]);

  const counts = useMemo<Record<TabKey, number>>(
    () => ({
      PENDING: applications.filter((a) => a.status === 'PENDING').length,
      APPROVED: applications.filter((a) => a.status === 'APPROVED').length,
      REJECTED: applications.filter((a) => a.status === 'REJECTED').length,
    }),
    [applications],
  );

  const openReview = (app: MentorApplication, action: 'APPROVED' | 'REJECTED') => {
    setReviewTarget(app);
    setReviewAction(action);
    setAdminNote('');
  };

  const handleReview = async () => {
    if (!token || !reviewTarget) return;
    setReviewing(true);
    try {
      await apiClient<ApiResponse>(`/users/mentor-applications/${reviewTarget.id}/status`, {
        method: 'PATCH',
        token,
        body: JSON.stringify({ status: reviewAction, adminNote }),
      });
      toast.success(
        reviewAction === 'APPROVED'
          ? 'Pengajuan disetujui. User sekarang berstatus mentor.'
          : 'Pengajuan ditolak.',
      );
      setReviewTarget(null);
      setAdminNote('');
      fetchApplications();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memproses pengajuan.');
    } finally {
      setReviewing(false);
    }
  };

  if (isLoading) return <PageLoader />;

  return (
    <div className="space-y-6">
      <div className="animate-slide-up">
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">Pengajuan mentor</h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1">
          Tinjau permohonan student yang ingin menjadi mentor di LMS HIMSIKA.
        </p>
      </div>

      <div className="flex gap-2 flex-wrap">
        {(Object.keys(TAB_META) as TabKey[]).map((key) => {
          const meta = TAB_META[key];
          const isActive = tab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={cn(
                'flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium transition-all cursor-pointer border',
                isActive
                  ? key === 'PENDING'
                    ? 'bg-amber-100 text-amber-700 border-amber-200'
                    : key === 'APPROVED'
                      ? 'bg-emerald-100 text-emerald-700 border-emerald-200'
                      : 'bg-red-100 text-red-700 border-red-200'
                  : 'bg-white text-[var(--text-secondary)] border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)]',
              )}
            >
              {meta.icon}
              {meta.label}
              <span
                className={cn(
                  'ml-1 text-xs px-1.5 py-0.5 rounded-full',
                  isActive ? 'bg-white/40' : 'bg-[var(--bg-elevated)]',
                )}
              >
                {counts[key]}
              </span>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<HiOutlineShieldCheck className="w-8 h-8" />}
          title={`Tidak ada pengajuan ${TAB_META[tab].label.toLowerCase()}`}
          description={
            tab === 'PENDING'
              ? 'Semua pengajuan sudah ditangani.'
              : 'Belum ada pengajuan dengan status ini.'
          }
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((app) => (
            <article
              key={app.id}
              className="bg-white rounded-xl border border-[var(--border-subtle)] shadow-[var(--shadow-sm)] overflow-hidden"
            >
              <div className="flex items-start justify-between gap-4 p-5 border-b border-[var(--border-subtle)]">
                <div className="flex items-center gap-3">
                  <Avatar
                    name={app.user?.name || app.user?.email || ''}
                    src={app.user?.avatarUrl}
                    size="md"
                  />
                  <div>
                    <p className="font-semibold text-[var(--text-primary)]">
                      {app.user?.name || '—'}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">{app.user?.email}</p>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      Diajukan {formatDateID(app.createdAt)}
                    </p>
                  </div>
                </div>
                <Badge variant={TAB_META[app.status as TabKey].badge}>
                  {TAB_META[app.status as TabKey].label}
                </Badge>
              </div>

              <div className="p-5 space-y-4">
                <div>
                  <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-1.5">
                    Alasan pengajuan
                  </p>
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                    {app.reason}
                  </p>
                </div>

                <div className="flex flex-wrap gap-4 text-sm">
                  <div className="text-[var(--text-secondary)]">
                    <span className="font-semibold text-[var(--text-primary)]">Keahlian:</span>{' '}
                    {app.expertise}
                  </div>
                  {app.portfolioLink && (
                    <a
                      href={app.portfolioLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 text-[var(--primary)] hover:underline"
                    >
                      <HiOutlineGlobeAlt className="w-4 h-4" aria-hidden />
                      Portfolio
                    </a>
                  )}
                  {app.cvUrl && (
                    <a
                      href={`${BACKEND_ORIGIN}${app.cvUrl}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      download
                      className="flex items-center gap-2 text-emerald-600 hover:underline"
                    >
                      <HiOutlineDocumentArrowDown className="w-4 h-4" aria-hidden />
                      Unduh CV
                    </a>
                  )}
                </div>

                {app.adminNote && (
                  <div className="p-3 rounded-lg bg-[var(--bg-elevated)] text-sm text-[var(--text-secondary)]">
                    <p className="text-xs font-semibold text-[var(--text-muted)] mb-1">
                      Catatan admin
                    </p>
                    {app.adminNote}
                  </div>
                )}
              </div>

              {app.status === 'PENDING' && (
                <div className="flex flex-wrap items-center gap-2 px-5 py-4 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40">
                  <Button
                    onClick={() => openReview(app, 'APPROVED')}
                    className="bg-emerald-600 hover:bg-emerald-700"
                  >
                    <HiOutlineCheckCircle className="w-4 h-4" /> Setujui
                  </Button>
                  <Button variant="secondary" onClick={() => openReview(app, 'REJECTED')}>
                    <HiOutlineXCircle className="w-4 h-4 text-red-600" /> Tolak
                  </Button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      <Modal
        isOpen={!!reviewTarget}
        onClose={() => setReviewTarget(null)}
        title={reviewAction === 'APPROVED' ? 'Setujui pengajuan mentor' : 'Tolak pengajuan mentor'}
      >
        <div className="space-y-4">
          {reviewTarget && (
            <div className="flex items-center gap-3 p-3 rounded-lg bg-[var(--bg-elevated)]">
              <Avatar
                name={reviewTarget.user?.name || ''}
                src={reviewTarget.user?.avatarUrl}
                size="sm"
              />
              <div>
                <p className="text-sm font-semibold">{reviewTarget.user?.name}</p>
                <p className="text-xs text-[var(--text-muted)]">{reviewTarget.user?.email}</p>
              </div>
            </div>
          )}

          {reviewAction === 'APPROVED' ? (
            <div className="flex items-center gap-2 p-3 bg-emerald-50 rounded-lg text-sm text-emerald-700">
              <HiOutlineCheckCircle className="w-5 h-5 flex-shrink-0" />
              Role user akan langsung berubah menjadi <strong>Mentor</strong>.
            </div>
          ) : (
            <div className="flex items-center gap-2 p-3 bg-red-50 rounded-lg text-sm text-red-700">
              <HiOutlineXCircle className="w-5 h-5 flex-shrink-0" />
              Pengajuan ditolak. User tetap sebagai Student.
            </div>
          )}

          <div>
            <label
              htmlFor="mentor-review-note"
              className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
            >
              {reviewAction === 'APPROVED' ? 'Catatan untuk mentor' : 'Catatan untuk student'}
              {reviewAction === 'REJECTED' && <span className="text-red-500"> *</span>}
            </label>
            <textarea
              id="mentor-review-note"
              value={adminNote}
              onChange={(e) => setAdminNote(e.target.value)}
              rows={3}
              placeholder={
                reviewAction === 'APPROVED'
                  ? 'Pesan sambutan untuk mentor baru…'
                  : 'Jelaskan singkat alasan penolakan…'
              }
              className="w-full px-3 py-2.5 text-sm rounded-lg border border-[var(--border-default)] focus:ring-2 focus:ring-[var(--primary)]/20 focus:border-[var(--primary)] outline-none resize-none"
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setReviewTarget(null)} disabled={reviewing}>
              Batal
            </Button>
            <Button
              onClick={handleReview}
              disabled={reviewAction === 'REJECTED' && !adminNote.trim()}
              isLoading={reviewing}
              className={
                reviewAction === 'APPROVED'
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-red-600 hover:bg-red-700'
              }
            >
              {reviewAction === 'APPROVED' ? 'Setujui' : 'Tolak'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
