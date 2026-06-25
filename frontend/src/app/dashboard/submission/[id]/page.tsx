'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  HiOutlineArrowLeft,
  HiOutlineDocumentArrowDown,
  HiOutlinePlusCircle,
  HiOutlineStar,
  HiOutlineTrash,
} from 'react-icons/hi2';
import toast from 'react-hot-toast';
import Avatar from '@/components/ui/Avatar';
import Badge, { type BadgeVariant } from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import RichTextEditor from '@/components/ui/RichTextEditor';
import { PageLoader } from '@/components/ui/Spinner';
import { apiClient } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { BACKEND_ORIGIN, cn, formatDateID } from '@/lib/utils';
import type { ApiResponse, Submission, SubmissionStatus } from '@/types';

const STATUS_META: Record<SubmissionStatus, { variant: BadgeVariant; label: string }> = {
  PENDING: { variant: 'default', label: 'Pending' },
  REVIEWED: { variant: 'info', label: 'Sedang direview' },
  ACCEPTED: { variant: 'success', label: 'Diterima' },
  REJECTED: { variant: 'error', label: 'Ditolak' },
};

interface ChecklistItem {
  item: string;
  checked: boolean;
}

export default function SubmissionReviewPage() {
  const { id } = useParams<{ id: string }>();
  const { token, user } = useAuth();

  const [submission, setSubmission] = useState<Submission | null>(null);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);

  const [rating, setRating] = useState(0);
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [notes, setNotes] = useState('');
  const [activeTab, setActiveTab] = useState<'pengantar' | 'kriteria' | 'penilaian' | 'lainnya'>(
    'pengantar',
  );

  const fetchSubmission = useCallback(async () => {
    if (!token || !id) return;
    try {
      const res = await apiClient<ApiResponse<Submission>>(`/submissions/${id}`, { token });
      if (res.data) {
        setSubmission(res.data);
        if (res.data.reviewData?.checklist) setChecklist(res.data.reviewData.checklist);
        if (res.data.reviewData?.notes) setNotes(res.data.reviewData.notes);
        if (res.data.rating) setRating(res.data.rating);
      }
    } catch {
      toast.error('Gagal memuat submission.');
    } finally {
      setLoading(false);
    }
  }, [id, token]);

  useEffect(() => {
    fetchSubmission();
  }, [fetchSubmission]);

  const handleClaim = async () => {
    if (!token) return;
    setClaiming(true);
    try {
      await apiClient<ApiResponse>(`/submissions/${id}/claim`, {
        method: 'PATCH',
        token,
        body: JSON.stringify({ status: 'REVIEWED' }),
      });
      toast.success('Submission diklaim. Mulai review sekarang.');
      setChecklist([{ item: '', checked: false }]);
      fetchSubmission();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengklaim submission.');
    } finally {
      setClaiming(false);
    }
  };

  const handleReview = async (status: 'ACCEPTED' | 'REJECTED') => {
    if (status === 'ACCEPTED' && rating === 0) {
      toast.error('Berikan rating (1–5 bintang) sebelum menerima submission.');
      return;
    }
    if (!token) return;
    setSubmittingReview(true);
    try {
      await apiClient<ApiResponse>(`/submissions/${id}/review`, {
        method: 'PATCH',
        token,
        body: JSON.stringify({
          status,
          rating: status === 'ACCEPTED' ? rating : undefined,
          reviewData: {
            checklist: checklist.filter((c) => c.item.trim()),
            notes: notes.trim() || undefined,
          },
        }),
      });
      toast.success(status === 'ACCEPTED' ? 'Submission diterima.' : 'Submission ditolak.');
      fetchSubmission();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengirim review.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const addItem = () => setChecklist((prev) => [...prev, { item: '', checked: false }]);
  const removeItem = (i: number) => setChecklist((prev) => prev.filter((_, idx) => idx !== i));
  const toggleItem = (i: number) =>
    setChecklist((prev) => prev.map((c, idx) => (idx === i ? { ...c, checked: !c.checked } : c)));
  const updateItem = (i: number, text: string) =>
    setChecklist((prev) => prev.map((c, idx) => (idx === i ? { ...c, item: text } : c)));

  if (loading) return <PageLoader />;
  if (!submission) {
    return (
      <div className="text-center py-16">
        <p className="text-sm text-slate-500">Submission tidak ditemukan.</p>
      </div>
    );
  }

  const config = submission.lesson?.submissionConfig;
  const tabContents = {
    pengantar: config?.introduction ?? '',
    kriteria: config?.criteria ?? '',
    penilaian: config?.grading ?? '',
    lainnya: config?.other ?? '',
  };

  const isClaimedByMe = submission.reviewerId === user?.id;
  const isAdminLike = user?.role === 'ADMIN' || user?.role === 'ROOT_ADMIN';
  const canReview = submission.status === 'REVIEWED' && (isClaimedByMe || isAdminLike);
  const isFinalized = submission.status === 'ACCEPTED' || submission.status === 'REJECTED';

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div className="flex items-center justify-between">
        <Link
          href="/dashboard/submissions"
          className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 transition-colors"
        >
          <HiOutlineArrowLeft className="w-4 h-4" />
          Kembali ke daftar submission
        </Link>
        <Badge variant={STATUS_META[submission.status].variant}>
          {STATUS_META[submission.status].label}
        </Badge>
      </div>

      <SectionShell title="Informasi submission">
        <div className="p-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="flex items-center gap-3">
            <Avatar
              name={submission.user?.name || '?'}
              src={submission.user?.avatarUrl}
              size="sm"
            />
            <div>
              <Label>Nama</Label>
              <p className="text-sm font-medium text-[var(--text-primary)]">
                {submission.user?.name}
              </p>
            </div>
          </div>
          <div>
            <Label>Course</Label>
            <p className="text-sm font-medium text-[var(--text-primary)]">
              {submission.lesson?.module?.course?.title}
            </p>
          </div>
          <div>
            <Label>Lesson</Label>
            <p className="text-sm font-medium text-[var(--text-primary)]">
              {submission.lesson?.title}
            </p>
          </div>
        </div>
      </SectionShell>

      <SectionShell title="Instruksi submission">
        <div className="flex border-b border-slate-200 overflow-x-auto">
          {(
            [
              ['pengantar', 'Pengantar'],
              ['kriteria', 'Kriteria'],
              ['penilaian', 'Penilaian'],
              ['lainnya', 'Lainnya'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={cn(
                'flex-1 px-3 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap',
                activeTab === key
                  ? 'text-[var(--primary)] border-b-2 border-[var(--primary)] bg-white'
                  : 'text-slate-500 hover:text-slate-700',
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="p-5 min-h-[100px]">
          {tabContents[activeTab] ? (
            <div
              className="lesson-content text-sm"
              dangerouslySetInnerHTML={{ __html: tabContents[activeTab] }}
            />
          ) : (
            <p className="text-sm text-slate-400 italic">Belum ada konten.</p>
          )}
        </div>
      </SectionShell>

      <SectionShell title="File submission">
        <div className="p-5 space-y-3">
          <div className="text-xs text-slate-400">
            Dikirim: {formatDateID(submission.createdAt)}
          </div>
          {submission.fileUrl ? (
            <a
              href={`${BACKEND_ORIGIN}${submission.fileUrl}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors"
            >
              <HiOutlineDocumentArrowDown className="w-4 h-4" />
              Unduh file ZIP
            </a>
          ) : (
            <p className="text-sm text-slate-400 italic">Tidak ada file yang diunggah.</p>
          )}
        </div>
      </SectionShell>

      {submission.status === 'PENDING' && (
        <div className="border-2 border-dashed border-slate-300 rounded-xl p-8 text-center">
          <HiOutlineStar className="w-10 h-10 text-slate-300 mx-auto mb-3" aria-hidden />
          <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-1">
            Submission siap di-review
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Klaim submission ini untuk mulai proses review.
          </p>
          <Button onClick={handleClaim} isLoading={claiming}>
            Saya akan review
          </Button>
        </div>
      )}

      {submission.status === 'REVIEWED' && !isClaimedByMe && !isAdminLike && (
        <div className="border border-blue-200 rounded-xl p-6 bg-blue-50 text-center">
          <p className="text-sm font-semibold text-blue-700">Submission sedang direview</p>
          <p className="text-xs text-blue-500 mt-1">
            Diklaim oleh {submission.reviewer?.name ?? 'reviewer lain'}.
          </p>
        </div>
      )}

      {canReview && (
        <SectionShell title="Form review">
          <div className="p-5 space-y-5">
            <div>
              <Label>Rating student (1–5)</Label>
              <StarRating value={rating} onChange={setRating} />
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <Label>Checklist</Label>
                <button
                  type="button"
                  onClick={addItem}
                  className="inline-flex items-center gap-1 text-xs text-[var(--primary)] hover:underline cursor-pointer"
                >
                  <HiOutlinePlusCircle className="w-3.5 h-3.5" />
                  Tambah item
                </button>
              </div>
              <div className="space-y-2">
                {checklist.map((item, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <button
                      type="button"
                      onClick={() => toggleItem(i)}
                      aria-label={item.checked ? 'Tandai belum tercapai' : 'Tandai tercapai'}
                      className={cn(
                        'mt-1.5 w-5 h-5 rounded border-2 flex items-center justify-center shrink-0 transition-colors cursor-pointer',
                        item.checked
                          ? 'bg-emerald-500 border-emerald-500 text-white'
                          : 'border-slate-300 hover:border-slate-400',
                      )}
                    >
                      {item.checked && (
                        <svg className="w-3 h-3" viewBox="0 0 12 12" fill="none">
                          <path
                            d="M2.5 6L5 8.5L9.5 3.5"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      )}
                    </button>
                    <div className="flex-1 min-w-0">
                      <RichTextEditor
                        content={item.item}
                        onChange={(html) => updateItem(i, html)}
                        placeholder="Kriteria review…"
                      />
                    </div>
                    {checklist.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeItem(i)}
                        aria-label="Hapus item"
                        className="mt-1.5 p-1 text-slate-400 hover:text-red-500 transition-colors cursor-pointer"
                      >
                        <HiOutlineTrash className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div>
              <Label>Catatan reviewer</Label>
              <RichTextEditor
                content={notes}
                onChange={setNotes}
                placeholder="Berikan feedback, saran, atau catatan tambahan…"
              />
            </div>

            <div className="flex gap-2 pt-2 border-t border-slate-100">
              <Button
                onClick={() => handleReview('ACCEPTED')}
                isLoading={submittingReview}
                className="flex-1 bg-emerald-600 hover:bg-emerald-700"
              >
                Terima submission
              </Button>
              <Button
                variant="danger"
                onClick={() => handleReview('REJECTED')}
                isLoading={submittingReview}
                className="flex-1"
              >
                Tolak
              </Button>
            </div>
          </div>
        </SectionShell>
      )}

      {isFinalized && (
        <SectionShell title="Hasil review">
          <div className="p-5 space-y-4">
            {submission.rating && (
              <div>
                <Label>Rating</Label>
                <StarRating value={submission.rating} readonly />
              </div>
            )}

            {submission.reviewData?.checklist && submission.reviewData.checklist.length > 0 && (
              <div>
                <Label>Checklist</Label>
                <div className="space-y-1.5">
                  {submission.reviewData.checklist.map((c, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <span
                        className={cn(
                          'text-sm mt-0.5 shrink-0',
                          c.checked ? 'text-emerald-500' : 'text-red-400',
                        )}
                        aria-hidden
                      >
                        {c.checked ? '✓' : '✗'}
                      </span>
                      <div
                        className="text-sm text-slate-700 lesson-content"
                        dangerouslySetInnerHTML={{ __html: c.item }}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {submission.reviewData?.notes && (
              <div>
                <Label>Catatan reviewer</Label>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <div
                    className="text-sm text-slate-700 lesson-content"
                    dangerouslySetInnerHTML={{ __html: submission.reviewData.notes }}
                  />
                </div>
              </div>
            )}

            {submission.reviewer && (
              <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                <Avatar
                  name={submission.reviewer.name}
                  src={submission.reviewer.avatarUrl}
                  size="xs"
                />
                <p className="text-xs text-slate-400">Direview oleh {submission.reviewer.name}</p>
              </div>
            )}
          </div>
        </SectionShell>
      )}
    </div>
  );
}

function SectionShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-5 py-3 bg-slate-50 border-b border-slate-200">
        <h3 className="text-sm font-semibold text-[var(--text-primary)]">{title}</h3>
      </div>
      {children}
    </div>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[10px] font-medium text-slate-400 uppercase tracking-wider mb-1">
      {children}
    </p>
  );
}

function StarRating({
  value,
  onChange,
  readonly = false,
}: {
  value: number;
  onChange?: (v: number) => void;
  readonly?: boolean;
}) {
  const [hover, setHover] = useState(0);
  return (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          disabled={readonly}
          onClick={() => onChange?.(star)}
          onMouseEnter={() => !readonly && setHover(star)}
          onMouseLeave={() => !readonly && setHover(0)}
          aria-label={`Beri rating ${star} bintang`}
          className={cn(
            'text-2xl transition-colors',
            readonly ? 'cursor-default' : 'cursor-pointer',
            star <= (hover || value) ? 'text-amber-400' : 'text-slate-200',
          )}
        >
          ★
        </button>
      ))}
    </div>
  );
}
