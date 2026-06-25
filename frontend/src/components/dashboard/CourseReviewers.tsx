'use client';

import { useState } from 'react';
import {
  HiOutlineChevronDown,
  HiOutlineChevronUp,
  HiOutlineTrash,
} from 'react-icons/hi2';
import toast from 'react-hot-toast';
import Avatar from '@/components/ui/Avatar';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import type { CourseReviewer, ReviewerStatus } from '@/types';

const VISIBLE_LIMIT = 2;

interface CourseReviewersProps {
  reviewers: CourseReviewer[];
  canApply: boolean;
  userStatus?: ReviewerStatus | null;
  isOwner?: boolean;
  onApply: () => void;
  onRemove?: (reviewerId: string, reason: string) => Promise<void>;
}

/** Daftar reviewer course, dengan aksi pengajuan & pengeluaran. */
export default function CourseReviewers({
  reviewers,
  canApply,
  userStatus,
  isOwner = false,
  onApply,
  onRemove,
}: CourseReviewersProps) {
  const [showAll, setShowAll] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<CourseReviewer | null>(null);
  const [removeReason, setRemoveReason] = useState('');
  const [removing, setRemoving] = useState(false);

  // Hanya tampilkan APPROVED, dedup berdasarkan userId
  const approved: CourseReviewer[] = [];
  const seen = new Set<string>();
  for (const r of reviewers) {
    if (r.status !== 'APPROVED' || seen.has(r.userId)) continue;
    seen.add(r.userId);
    approved.push(r);
  }

  const totalCount = approved.length;
  const visible = showAll ? approved : approved.slice(0, VISIBLE_LIMIT);
  const hasMore = totalCount > VISIBLE_LIMIT;

  const handleConfirmRemove = async () => {
    if (!removeTarget || !onRemove || !removeReason.trim()) return;
    setRemoving(true);
    try {
      await onRemove(removeTarget.id, removeReason.trim());
      toast.success(`${removeTarget.user.name} dikeluarkan dari daftar reviewer.`);
      setRemoveTarget(null);
      setRemoveReason('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengeluarkan reviewer');
    } finally {
      setRemoving(false);
    }
  };

  return (
    <>
      <div className="rounded-xl bg-white border border-[var(--border-subtle)] shadow-[var(--shadow-sm)] overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">Reviewer</h3>
          {totalCount > 0 && (
            <span className="text-xs text-[var(--text-muted)]">{totalCount} reviewer</span>
          )}
        </div>

        <div className="p-5">
          {totalCount === 0 ? (
            <p className="text-sm text-[var(--text-muted)] text-center py-3">
              Belum ada reviewer untuk course ini.
            </p>
          ) : (
            <div className="space-y-3">
              {visible.map((r) => (
                <div key={r.id} className="flex items-center gap-3 group">
                  <Avatar name={r.user.name || ''} src={r.user.avatarUrl} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                      {r.user.name}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">Reviewer</p>
                  </div>
                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => {
                        setRemoveTarget(r);
                        setRemoveReason('');
                      }}
                      className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-red-400 hover:text-red-600 hover:bg-red-50 transition-all cursor-pointer"
                      title="Keluarkan reviewer"
                      aria-label={`Keluarkan ${r.user.name}`}
                    >
                      <HiOutlineTrash className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}

              {hasMore && (
                <button
                  type="button"
                  onClick={() => setShowAll((v) => !v)}
                  className="flex items-center gap-1 text-xs text-[var(--primary)] font-medium hover:underline cursor-pointer mt-1"
                >
                  {showAll ? (
                    <>
                      <HiOutlineChevronUp className="w-3 h-3" /> Tampilkan lebih sedikit
                    </>
                  ) : (
                    <>
                      <HiOutlineChevronDown className="w-3 h-3" /> Lihat semua (
                      {totalCount - VISIBLE_LIMIT} lainnya)
                    </>
                  )}
                </button>
              )}
            </div>
          )}

          {userStatus === 'PENDING' ? (
            <div className="w-full mt-3 px-4 py-2.5 rounded-xl text-sm font-medium text-orange-700 bg-orange-50 border border-orange-200 flex items-center justify-center gap-2">
              Menunggu persetujuan
            </div>
          ) : canApply ? (
            <button
              type="button"
              onClick={onApply}
              className="w-full mt-3 px-4 py-2.5 rounded-xl text-sm font-medium text-[var(--primary)] bg-[var(--primary-light)] hover:bg-[var(--primary-muted)] transition-colors cursor-pointer"
            >
              + Ajukan sebagai reviewer
            </button>
          ) : null}
        </div>
      </div>

      <Modal
        isOpen={!!removeTarget}
        onClose={() => {
          setRemoveTarget(null);
          setRemoveReason('');
        }}
        title="Keluarkan reviewer"
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)]">
            Kamu akan mengeluarkan <strong>{removeTarget?.user.name}</strong> dari daftar reviewer.
            Yang bersangkutan juga otomatis keluar dari group chat course.
          </p>
          <div>
            <label
              htmlFor="reviewer-remove-reason"
              className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5 uppercase tracking-wide"
            >
              Alasan pengeluaran <span className="text-red-500">*</span>
            </label>
            <textarea
              id="reviewer-remove-reason"
              value={removeReason}
              onChange={(e) => setRemoveReason(e.target.value)}
              placeholder="Tuliskan alasan singkat…"
              rows={3}
              className="w-full px-4 py-3 rounded-xl text-sm bg-slate-50 border border-slate-200 focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/10 transition-all resize-none"
            />
          </div>
          <div className="flex items-center justify-end gap-2 pt-1">
            <Button
              variant="ghost"
              onClick={() => {
                setRemoveTarget(null);
                setRemoveReason('');
              }}
              disabled={removing}
            >
              Batal
            </Button>
            <Button
              variant="danger"
              onClick={handleConfirmRemove}
              disabled={removing || !removeReason.trim()}
              isLoading={removing}
            >
              Ya, keluarkan
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
