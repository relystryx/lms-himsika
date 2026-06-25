'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { HiOutlineBookOpen, HiOutlineMagnifyingGlass } from 'react-icons/hi2';
import toast from 'react-hot-toast';
import Avatar from '@/components/ui/Avatar';
import Badge, { type BadgeVariant } from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import EmptyState from '@/components/ui/EmptyState';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import { PageLoader } from '@/components/ui/Spinner';
import { apiClient } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cn, formatDateID } from '@/lib/utils';
import type { ApiResponse, Course, CourseStatus } from '@/types';

type TabKey = 'ALL' | CourseStatus;

const TABS: { key: TabKey; label: string }[] = [
  { key: 'ALL', label: 'Semua' },
  { key: 'PUBLISHED', label: 'Terpublikasi' },
  { key: 'UPDATE', label: 'Update' },
  { key: 'PENDING', label: 'Pending' },
  { key: 'DRAFT', label: 'Draft' },
  { key: 'ARCHIVED', label: 'Arsip' },
];

const STATUS_META: Record<CourseStatus, { variant: BadgeVariant; label: string }> = {
  DRAFT: { variant: 'default', label: 'Draft' },
  PENDING: { variant: 'warning', label: 'Pending' },
  UPDATE: { variant: 'warning', label: 'Update' },
  PUBLISHED: { variant: 'success', label: 'Terpublikasi' },
  ARCHIVED: { variant: 'default', label: 'Arsip' },
};

interface ActionModalState {
  course: Course;
  message: string;
}

export default function AdminCoursesPage() {
  const { token } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<TabKey>('ALL');

  const [approveModal, setApproveModal] = useState<ActionModalState | null>(null);
  const [rejectModal, setRejectModal] = useState<ActionModalState | null>(null);
  const [confirmArchive, setConfirmArchive] = useState<Course | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Course | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchCourses = useCallback(async () => {
    if (!token) return;
    try {
      const res = await apiClient<ApiResponse<Course[]>>('/courses', { token });
      setCourses(res.data ?? []);
    } catch {
      toast.error('Gagal memuat data course.');
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchCourses();
  }, [fetchCourses]);

  const filtered = useMemo(() => {
    let result = courses;
    if (tab !== 'ALL') result = result.filter((c) => c.status === tab);
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (c) => c.title.toLowerCase().includes(q) || c.mentor?.name?.toLowerCase().includes(q),
      );
    }
    return result;
  }, [courses, tab, search]);

  const counts = useMemo<Record<TabKey, number>>(() => {
    const c: Record<string, number> = { ALL: courses.length };
    courses.forEach((course) => {
      c[course.status] = (c[course.status] ?? 0) + 1;
    });
    return c as Record<TabKey, number>;
  }, [courses]);

  const updateCourseStatus = (id: string, status: CourseStatus) => {
    setCourses((prev) => prev.map((c) => (c.id === id ? { ...c, status } : c)));
  };

  const handleApprove = async () => {
    if (!approveModal || !token || !approveModal.message.trim()) return;
    setActionLoading(true);
    try {
      await apiClient(`/courses/${approveModal.course.id}/approve-publish`, {
        method: 'PATCH',
        token,
        body: JSON.stringify({ message: approveModal.message }),
      });
      updateCourseStatus(approveModal.course.id, 'PUBLISHED');
      toast.success('Course berhasil dipublikasi.');
      setApproveModal(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menyetujui course.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async () => {
    if (!rejectModal || !token || !rejectModal.message.trim()) return;
    setActionLoading(true);
    try {
      const res = await apiClient<ApiResponse<{ status: CourseStatus }>>(
        `/courses/${rejectModal.course.id}/reject-publish`,
        {
          method: 'PATCH',
          token,
          body: JSON.stringify({ reason: rejectModal.message }),
        },
      );
      updateCourseStatus(rejectModal.course.id, res.data?.status ?? 'ARCHIVED');
      toast.success(
        rejectModal.course.status === 'UPDATE'
          ? 'Update course ditolak.'
          : 'Course ditolak dan dipindahkan ke arsip.',
      );
      setRejectModal(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menolak course.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleArchive = async () => {
    if (!confirmArchive || !token) return;
    setActionLoading(true);
    try {
      await apiClient(`/courses/${confirmArchive.id}/status`, {
        method: 'PATCH',
        token,
        body: JSON.stringify({ status: 'ARCHIVED' }),
      });
      updateCourseStatus(confirmArchive.id, 'ARCHIVED');
      toast.success('Course diarsipkan.');
      setConfirmArchive(null);
    } catch {
      toast.error('Gagal mengarsipkan course.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleRestore = async (course: Course) => {
    if (!token) return;
    try {
      await apiClient(`/courses/${course.id}/status`, {
        method: 'PATCH',
        token,
        body: JSON.stringify({ status: 'DRAFT' }),
      });
      updateCourseStatus(course.id, 'DRAFT');
      toast.success('Course dikembalikan ke draft.');
    } catch {
      toast.error('Gagal mengembalikan course.');
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete || !token) return;
    setActionLoading(true);
    try {
      await apiClient(`/courses/${confirmDelete.id}`, { method: 'DELETE', token });
      setCourses((prev) => prev.filter((c) => c.id !== confirmDelete.id));
      toast.success('Course dihapus permanen.');
      setConfirmDelete(null);
    } catch {
      toast.error('Gagal menghapus course.');
    } finally {
      setActionLoading(false);
    }
  };

  if (isLoading) return <PageLoader />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 animate-slide-up">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Kelola course</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            {courses.length} course terdaftar di sistem.
          </p>
        </div>
        <div className="w-full sm:w-80">
          <Input
            placeholder="Cari course atau mentor…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            leftIcon={<HiOutlineMagnifyingGlass />}
          />
        </div>
      </div>

      <div className="flex gap-1 overflow-x-auto pb-1">
        {TABS.map((t) => {
          const isActive = tab === t.key;
          const count = counts[t.key] ?? 0;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={cn(
                'flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap cursor-pointer',
                isActive
                  ? 'bg-[var(--primary)] text-white shadow-sm'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]',
              )}
            >
              {t.label}
              {count > 0 && (
                <span
                  className={cn(
                    'ml-1 text-xs px-1.5 rounded-full',
                    isActive ? 'bg-white/20' : 'bg-[var(--bg-elevated)]',
                  )}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<HiOutlineBookOpen className="w-8 h-8" />}
          title="Tidak ada course"
          description={search ? 'Tidak ada course yang cocok pencarianmu.' : 'Belum ada course di kategori ini.'}
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((course) => (
            <CourseRow
              key={course.id}
              course={course}
              onApprove={() => setApproveModal({ course, message: '' })}
              onReject={() => setRejectModal({ course, message: '' })}
              onArchive={() => setConfirmArchive(course)}
              onRestore={() => handleRestore(course)}
              onDelete={() => setConfirmDelete(course)}
            />
          ))}
        </div>
      )}

      <ApproveRejectModal
        state={approveModal}
        setState={setApproveModal}
        loading={actionLoading}
        onConfirm={handleApprove}
        kind="approve"
      />

      <ApproveRejectModal
        state={rejectModal}
        setState={setRejectModal}
        loading={actionLoading}
        onConfirm={handleReject}
        kind="reject"
      />

      <Modal
        isOpen={!!confirmArchive}
        onClose={() => setConfirmArchive(null)}
        title="Arsipkan course"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)]">
            Course <span className="font-semibold">{confirmArchive?.title}</span> akan dipindahkan
            ke arsip dan tidak lagi tampil di katalog student.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setConfirmArchive(null)} disabled={actionLoading}>
              Batal
            </Button>
            <Button onClick={handleArchive} isLoading={actionLoading} className="bg-amber-500 hover:bg-amber-600">
              Arsipkan
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        title="Hapus course permanen"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)]">
            Course <span className="font-semibold">{confirmDelete?.title}</span> akan dihapus secara
            permanen. Tindakan ini tidak dapat dibatalkan.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setConfirmDelete(null)} disabled={actionLoading}>
              Batal
            </Button>
            <Button variant="danger" onClick={handleDelete} isLoading={actionLoading}>
              Hapus
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

/* ─────────── Row card ─────────── */

interface CourseRowProps {
  course: Course;
  onApprove: () => void;
  onReject: () => void;
  onArchive: () => void;
  onRestore: () => void;
  onDelete: () => void;
}

function CourseRow({ course, onApprove, onReject, onArchive, onRestore, onDelete }: CourseRowProps) {
  const meta = STATUS_META[course.status];
  const totalLessons =
    course.modules?.reduce((acc, m) => acc + (m._count?.lessons ?? 0), 0) ?? 0;

  const dateLabel = (() => {
    if (course.status === 'DRAFT') return null;
    const formatted = formatDateID(course.updatedAt || course.createdAt);
    switch (course.status) {
      case 'PUBLISHED':
        return `Dipublikasi ${formatted}`;
      case 'PENDING':
      case 'UPDATE':
        return `Diajukan ${formatted}`;
      case 'ARCHIVED':
        return `Diarsipkan ${formatted}`;
      default:
        return null;
    }
  })();

  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 bg-white rounded-xl border border-[var(--border-subtle)] shadow-[var(--shadow-sm)] hover:shadow-[var(--shadow-md)] transition-all">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <Avatar
            name={course.mentor?.name || 'Mentor'}
            src={course.mentor?.avatarUrl}
            size="xs"
          />
          <div className="flex flex-col min-w-0">
            <span className="text-xs font-medium text-[var(--text-secondary)] truncate">
              {course.mentor?.name || 'Tanpa mentor'}
            </span>
            <span className="text-[10px] text-[var(--text-muted)] truncate">
              {course.mentor?.email}
            </span>
          </div>
        </div>

        {dateLabel && (
          <p className="text-[10px] text-[var(--text-muted)] mb-1.5">{dateLabel}</p>
        )}

        <div className="flex items-center gap-2 mb-1 flex-wrap">
          <Link
            href={`/dashboard/admin/course/${course.id}`}
            className="text-base font-semibold text-[var(--text-primary)] hover:text-[var(--primary)] transition-colors"
          >
            {course.title}
          </Link>
          <Badge variant={meta.variant}>{meta.label}</Badge>
        </div>

        <p className="text-xs text-[var(--text-muted)]">
          {course._count?.modules ?? 0} module · {totalLessons} lesson ·{' '}
          {course._count?.enrollments ?? 0} peserta
        </p>
      </div>

      <div className="flex gap-2 flex-wrap">
        {(course.status === 'PENDING' || course.status === 'UPDATE') && (
          <>
            <Button size="sm" onClick={onApprove} className="bg-emerald-500 hover:bg-emerald-600">
              Setujui
            </Button>
            <Button size="sm" variant="danger" onClick={onReject}>
              Tolak
            </Button>
          </>
        )}
        {(course.status === 'PUBLISHED' ||
          course.status === 'PENDING' ||
          course.status === 'UPDATE') && (
          <Link href={`/dashboard/course/${course.id}?view=snapshot`}>
            <Button size="sm" variant="secondary">
              Lihat detail
            </Button>
          </Link>
        )}
        {course.status === 'PUBLISHED' && (
          <Button size="sm" onClick={onArchive} className="bg-amber-500 hover:bg-amber-600">
            Arsipkan
          </Button>
        )}
        {course.status === 'DRAFT' && (
          <Button size="sm" variant="danger" onClick={onDelete}>
            Hapus
          </Button>
        )}
        {course.status === 'ARCHIVED' && (
          <>
            <Button size="sm" variant="secondary" onClick={onRestore}>
              Kembalikan ke draft
            </Button>
            <Button size="sm" variant="danger" onClick={onDelete}>
              Hapus permanen
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

/* ─────────── Approve / Reject modal (shared) ─────────── */

interface ApproveRejectModalProps {
  state: ActionModalState | null;
  setState: (s: ActionModalState | null) => void;
  loading: boolean;
  onConfirm: () => void;
  kind: 'approve' | 'reject';
}

function ApproveRejectModal({ state, setState, loading, onConfirm, kind }: ApproveRejectModalProps) {
  const isApprove = kind === 'approve';
  const isUpdate = state?.course.status === 'UPDATE';
  const title = isApprove
    ? isUpdate
      ? 'Setujui update course'
      : 'Setujui publikasi course'
    : isUpdate
      ? 'Tolak update course'
      : 'Tolak publikasi course';

  return (
    <Modal isOpen={!!state} onClose={() => setState(null)} title={title}>
      <div className="space-y-4">
        <p className="text-sm text-[var(--text-secondary)]">
          {isApprove ? (
            <>
              Course <span className="font-semibold">{state?.course.title}</span> akan{' '}
              {isUpdate ? 'di-update' : 'dipublikasi'} dan tersedia di katalog student.
            </>
          ) : (
            <>
              Pengajuan {isUpdate ? 'update' : 'publikasi'}{' '}
              <span className="font-semibold">{state?.course.title}</span> akan ditolak.{' '}
              {isUpdate
                ? 'Course kembali ke versi publikasi sebelumnya.'
                : 'Course dipindahkan ke arsip.'}
            </>
          )}
        </p>
        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-[var(--text-secondary)]">
            {isApprove ? 'Catatan persetujuan' : 'Alasan penolakan'}{' '}
            <span className="text-red-500">*</span>
          </label>
          <textarea
            value={state?.message ?? ''}
            onChange={(e) => setState(state ? { ...state, message: e.target.value } : null)}
            placeholder={
              isApprove
                ? 'Pesan untuk mentor terkait persetujuan…'
                : 'Tuliskan alasan agar mentor dapat memperbaikinya…'
            }
            rows={4}
            maxLength={500}
            className={cn(
              'w-full px-3 py-2.5 rounded-xl text-sm bg-white text-[var(--text-primary)] placeholder-[var(--text-muted)] border border-[var(--border-default)] focus:outline-none focus:ring-2 transition-all resize-none',
              isApprove
                ? 'focus:ring-[var(--primary)]/20 focus:border-[var(--primary)]'
                : 'focus:ring-red-400/20 focus:border-red-400',
            )}
          />
          <p className="text-[10px] text-[var(--text-muted)] text-right">
            {(state?.message.length ?? 0)}/500
          </p>
        </div>
        <div className="flex justify-end gap-3 pt-1">
          <Button variant="ghost" onClick={() => setState(null)} disabled={loading}>
            Batal
          </Button>
          <Button
            onClick={onConfirm}
            isLoading={loading}
            disabled={!state?.message.trim()}
            className={
              isApprove ? 'bg-emerald-500 hover:bg-emerald-600' : 'bg-red-500 hover:bg-red-600'
            }
          >
            {isApprove ? 'Setujui' : 'Tolak'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
