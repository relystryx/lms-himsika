'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import {
  HiOutlineArrowLeft,
  HiOutlineArrowUpTray,
  HiOutlineBookOpen,
  HiOutlineChevronDown,
  HiOutlineChevronRight,
  HiOutlineCloudArrowUp,
  HiOutlineDocumentText,
  HiOutlineEye,
  HiOutlineInformationCircle,
  HiOutlineLockClosed,
  HiOutlinePencil,
  HiOutlinePencilSquare,
  HiOutlinePhoto,
  HiOutlinePlayCircle,
  HiOutlinePlusCircle,
  HiOutlineQuestionMarkCircle,
  HiOutlineTrash,
  HiOutlineUserGroup,
} from 'react-icons/hi2';
import toast from 'react-hot-toast';
import Avatar from '@/components/ui/Avatar';
import Badge, { type BadgeVariant } from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import CourseThumbnail from '@/components/ui/CourseThumbnail';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import { PageLoader } from '@/components/ui/Spinner';
import { apiClient, apiUpload } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';
import type { ApiResponse, Course, CourseStatus, LessonType } from '@/types';

const MAX_THUMBNAIL_BYTES = 5 * 1024 * 1024;
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const STATUS_META: Record<CourseStatus, { variant: BadgeVariant; label: string }> = {
  DRAFT: { variant: 'warning', label: 'Draft' },
  PENDING: { variant: 'info', label: 'Menunggu review' },
  UPDATE: { variant: 'info', label: 'Menunggu approval update' },
  PUBLISHED: { variant: 'success', label: 'Terpublikasi' },
  ARCHIVED: { variant: 'default', label: 'Arsip' },
};

const LESSON_ICON: Record<LessonType, React.ReactNode> = {
  CONTENT: <HiOutlineDocumentText className="w-4 h-4" />,
  QUIZ: <HiOutlineQuestionMarkCircle className="w-4 h-4" />,
  SUBMISSION: <HiOutlineArrowUpTray className="w-4 h-4" />,
};

export default function CourseEditorPage() {
  const { courseId } = useParams<{ courseId: string }>();
  const { user, token } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const viewParam = searchParams.get('view');
  const isSnapshotView = viewParam === 'snapshot';

  const [course, setCourse] = useState<Course | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [previewMode, setPreviewMode] = useState(isSnapshotView);

  const thumbnailInputRef = useRef<HTMLInputElement>(null);
  const [uploadingThumb, setUploadingThumb] = useState(false);

  const [editingMeta, setEditingMeta] = useState(false);
  const [editForm, setEditForm] = useState({ title: '', description: '' });
  const [savingCourse, setSavingCourse] = useState(false);

  const [showModuleModal, setShowModuleModal] = useState(false);
  const [moduleForm, setModuleForm] = useState({ title: '' });
  const [savingModule, setSavingModule] = useState(false);
  const [editingModuleId, setEditingModuleId] = useState<string | null>(null);
  const [editModuleTitle, setEditModuleTitle] = useState('');
  const [savingEditModule, setSavingEditModule] = useState(false);

  const [showPublishModal, setShowPublishModal] = useState(false);
  const [publishNote, setPublishNote] = useState('');
  const [publishing, setPublishing] = useState(false);

  const [deleteModuleId, setDeleteModuleId] = useState<string | null>(null);
  const [deleteLessonInfo, setDeleteLessonInfo] = useState<{
    moduleId: string;
    lessonId: string;
  } | null>(null);

  const fetchCourse = useCallback(async () => {
    if (!token || !courseId) return;
    try {
      const url = `/courses/${courseId}${viewParam ? `?view=${viewParam}` : ''}`;
      const res = await apiClient<ApiResponse<Course>>(url, { token });
      setCourse(res.data ?? null);
      if (res.data) {
        setEditForm({ title: res.data.title, description: res.data.description ?? '' });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memuat course.');
    } finally {
      setIsLoading(false);
    }
  }, [token, courseId, viewParam]);

  useEffect(() => {
    fetchCourse();
  }, [fetchCourse]);

  const toggleModule = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleThumbnailChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !token) return;
    if (file.size > MAX_THUMBNAIL_BYTES) {
      toast.error('Ukuran file maksimal 5 MB.');
      return;
    }
    if (!ACCEPTED_TYPES.includes(file.type)) {
      toast.error('Format harus JPG, PNG, atau WebP.');
      return;
    }
    setUploadingThumb(true);
    try {
      const fd = new FormData();
      fd.append('thumbnail', file);
      await apiUpload<ApiResponse>(`/courses/${courseId}/thumbnail`, fd, token, 'PATCH');
      toast.success('Thumbnail diperbarui.');
      fetchCourse();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengunggah thumbnail.');
    } finally {
      setUploadingThumb(false);
      if (thumbnailInputRef.current) thumbnailInputRef.current.value = '';
    }
  };

  const handleUpdateCourse = async () => {
    if (!editForm.title.trim() || !token) {
      toast.error('Judul wajib diisi.');
      return;
    }
    setSavingCourse(true);
    try {
      await apiClient<ApiResponse>(`/courses/${courseId}`, {
        method: 'PUT',
        token,
        body: JSON.stringify(editForm),
      });
      toast.success('Course diperbarui.');
      setEditingMeta(false);
      fetchCourse();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menyimpan perubahan.');
    } finally {
      setSavingCourse(false);
    }
  };

  const handleCreateModule = async () => {
    if (!moduleForm.title.trim() || !token) return;
    setSavingModule(true);
    try {
      await apiClient<ApiResponse>(`/courses/${courseId}/modules`, {
        method: 'POST',
        token,
        body: JSON.stringify(moduleForm),
      });
      toast.success('Module ditambahkan.');
      setShowModuleModal(false);
      setModuleForm({ title: '' });
      fetchCourse();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menambah module.');
    } finally {
      setSavingModule(false);
    }
  };

  const handleUpdateModule = async () => {
    if (!editingModuleId || !editModuleTitle.trim() || !token) return;
    setSavingEditModule(true);
    try {
      await apiClient<ApiResponse>(`/courses/${courseId}/modules/${editingModuleId}`, {
        method: 'PUT',
        token,
        body: JSON.stringify({ title: editModuleTitle }),
      });
      toast.success('Module diperbarui.');
      setEditingModuleId(null);
      fetchCourse();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memperbarui module.');
    } finally {
      setSavingEditModule(false);
    }
  };

  const handleDeleteModule = async () => {
    if (!deleteModuleId || !token) return;
    try {
      await apiClient<ApiResponse>(`/courses/${courseId}/modules/${deleteModuleId}`, {
        method: 'DELETE',
        token,
      });
      toast.success('Module dihapus.');
      setDeleteModuleId(null);
      fetchCourse();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menghapus module.');
    }
  };

  const handleCreateLesson = async (moduleId: string) => {
    if (!token) return;
    try {
      const res = await apiClient<ApiResponse<{ id: string }>>(
        `/courses/${courseId}/modules/${moduleId}/lessons`,
        {
          method: 'POST',
          token,
          body: JSON.stringify({ title: 'Lesson baru' }),
        },
      );
      const lessonId = res.data?.id;
      if (lessonId) router.push(`/dashboard/course/${courseId}/lesson/${lessonId}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal membuat lesson.');
    }
  };

  const handleDeleteLesson = async () => {
    if (!deleteLessonInfo || !token) return;
    const { moduleId, lessonId } = deleteLessonInfo;
    try {
      await apiClient<ApiResponse>(`/courses/${courseId}/modules/${moduleId}/lessons/${lessonId}`, {
        method: 'DELETE',
        token,
      });
      toast.success('Lesson dihapus.');
      setDeleteLessonInfo(null);
      fetchCourse();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menghapus lesson.');
    }
  };

  const handleRequestPublish = async () => {
    if (!publishNote.trim() || !token) {
      toast.error('Catatan pengajuan wajib diisi.');
      return;
    }
    setPublishing(true);
    try {
      await apiClient<ApiResponse>(`/courses/${courseId}/request-publish`, {
        method: 'PATCH',
        token,
        body: JSON.stringify({ note: publishNote }),
      });
      toast.success('Pengajuan publikasi terkirim ke admin.');
      setShowPublishModal(false);
      setPublishNote('');
      fetchCourse();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengirim pengajuan publikasi.');
    } finally {
      setPublishing(false);
    }
  };

  if (isLoading) return <PageLoader />;
  if (!course) {
    return (
      <div className="text-center py-20 text-[var(--text-muted)]">Course tidak ditemukan.</div>
    );
  }

  const totalLessons =
    course.totalLessons ??
    course.modules?.reduce((sum, m) => sum + (m.lessons?.length ?? 0), 0) ??
    0;
  const statusMeta = STATUS_META[course.status];

  /* ─────────── Preview mode ─────────── */
  if (previewMode) {
    return (
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center justify-between p-4 rounded-xl bg-amber-50 border border-amber-200 flex-wrap gap-2">
          <div className="flex items-center gap-2 text-amber-700">
            <HiOutlineEye className="w-5 h-5" aria-hidden />
            <span className="text-sm font-medium">
              {isSnapshotView ? 'Snapshot preview — versi yang diajukan' : 'Mode preview'}
            </span>
          </div>
          {isSnapshotView ? (
            <Link
              href="/dashboard/admin/courses"
              className="flex items-center gap-1.5 text-sm font-medium text-amber-700 hover:text-amber-900 transition-colors"
            >
              <HiOutlineArrowLeft className="w-4 h-4" />
              Kembali ke daftar course
            </Link>
          ) : (
            <Button size="sm" variant="outline" onClick={() => setPreviewMode(false)}>
              <HiOutlinePencilSquare className="w-4 h-4" />
              Kembali ke editor
            </Button>
          )}
        </div>

        <div className="surface-card overflow-hidden animate-slide-up">
          <div className="relative">
            <CourseThumbnail
              thumbnailUrl={course.thumbnail}
              title={course.title}
              className="h-40 sm:h-48 w-full"
            />
            <div
              className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent pointer-events-none"
              aria-hidden
            />
          </div>
          <div className="p-6 sm:p-8">
            <h1 className="text-2xl sm:text-3xl font-bold mb-2 text-[var(--text-primary)]">
              {course.title}
            </h1>
            <p className="text-[var(--text-secondary)] mb-5 leading-relaxed">
              {course.description || 'Belum ada deskripsi course.'}
            </p>
            <div className="flex items-center gap-3 mb-4">
              <Avatar name={course.mentor?.name} src={course.mentor?.avatarUrl} size="md" />
              <div>
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  {course.mentor?.name}
                </p>
                <p className="text-xs text-[var(--text-muted)]">Mentor</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-sm text-[var(--text-muted)]">
              <div className="flex items-center gap-1.5">
                <HiOutlineBookOpen className="w-4 h-4" />
                {course.modules?.length ?? 0} module · {totalLessons} lesson
              </div>
              <div className="flex items-center gap-1.5">
                <HiOutlineUserGroup className="w-4 h-4" />
                {course._count?.enrollments ?? 0} peserta
              </div>
            </div>
          </div>
        </div>

        <Card padding="lg">
          <h2 className="text-lg font-semibold mb-4 text-[var(--text-primary)]">Kurikulum</h2>
          <div className="space-y-2">
            {course.modules?.map((mod, modIdx) => (
              <div
                key={mod.id}
                className="rounded-xl border border-[var(--border-subtle)] overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => toggleModule(mod.id)}
                  className="w-full flex items-center justify-between p-4 text-left hover:bg-[var(--bg-elevated)]/50 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    {expanded.has(mod.id) ? (
                      <HiOutlineChevronDown className="w-4 h-4 text-[var(--text-muted)] flex-shrink-0" />
                    ) : (
                      <HiOutlineChevronRight className="w-4 h-4 text-[var(--text-muted)] flex-shrink-0" />
                    )}
                    <div>
                      <p className="text-sm font-medium text-[var(--text-primary)]">{mod.title}</p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {mod.lessons?.length ?? 0} lesson
                      </p>
                    </div>
                  </div>
                </button>

                {expanded.has(mod.id) && (
                  <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-base)]/30">
                    {mod.lessons?.map((lesson, lessonIdx) => {
                      const isFirst = lessonIdx === 0 && modIdx === 0;
                      const href = `/dashboard/course/${courseId}/lesson/${lesson.id}${
                        viewParam ? `?view=${viewParam}` : ''
                      }`;
                      return (
                        <Link
                          key={lesson.id}
                          href={href}
                          className="w-full flex items-center gap-3 px-4 py-3 text-sm border-b border-[var(--border-subtle)] last:border-b-0 hover:bg-[var(--bg-elevated)]/30 transition-colors group"
                        >
                          {isFirst ? (
                            <HiOutlinePlayCircle className="w-4 h-4 text-[var(--primary)] flex-shrink-0" />
                          ) : (
                            <HiOutlineLockClosed className="w-4 h-4 text-[var(--text-muted)] flex-shrink-0" />
                          )}
                          <span className="text-[var(--text-secondary)] flex-1 text-left group-hover:text-[var(--primary)] transition-colors">
                            {lesson.title}
                          </span>
                          <span className="text-[var(--text-muted)]" aria-label={lesson.type}>
                            {LESSON_ICON[lesson.type]}
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>
        </Card>
      </div>
    );
  }

  /* ─────────── Editor mode ─────────── */
  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between animate-slide-up flex-wrap gap-2">
        <button
          type="button"
          onClick={() =>
            router.push(
              user?.role === 'MENTOR'
                ? '/dashboard/mentor/my-courses'
                : '/dashboard/admin/my-courses',
            )
          }
          className="flex items-center gap-2 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
        >
          <HiOutlineArrowLeft className="w-4 h-4" />
          Kembali
        </button>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setPreviewMode(true)}>
            <HiOutlineEye className="w-4 h-4" />
            Preview
          </Button>

          {(course.status === 'DRAFT' || course.status === 'PUBLISHED') && !isSnapshotView && (
            <Button size="sm" onClick={() => setShowPublishModal(true)}>
              <HiOutlineCloudArrowUp className="w-4 h-4" />
              {course.status === 'PUBLISHED' ? 'Ajukan update' : 'Ajukan publikasi'}
            </Button>
          )}
          {(course.status === 'PENDING' || course.status === 'UPDATE') && (
            <Button size="sm" disabled variant="outline">
              Menunggu review admin
            </Button>
          )}
        </div>
      </div>

      {course.status === 'PUBLISHED' && !isSnapshotView && (
        <div className="flex items-start gap-3 p-4 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 animate-slide-up">
          <HiOutlineInformationCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-medium">Course sudah dipublikasi</p>
            <p className="text-blue-600 mt-0.5">
              Perubahan pada draft ini belum terlihat oleh student. Klik{' '}
              <strong>Ajukan update</strong> untuk mempublikasikan perubahan terbaru.
            </p>
          </div>
        </div>
      )}

      <div className="surface-card overflow-hidden">
        <div className="relative group">
          <CourseThumbnail
            thumbnailUrl={course.thumbnail}
            title={course.title}
            className="h-48 w-full"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent pointer-events-none"
            aria-hidden
          />
          <button
            type="button"
            onClick={() => thumbnailInputRef.current?.click()}
            disabled={uploadingThumb}
            className="absolute inset-0 flex items-center justify-center bg-black/0 group-hover:bg-black/40 transition-all cursor-pointer"
            aria-label="Ganti thumbnail"
          >
            <div className="opacity-0 group-hover:opacity-100 flex flex-col items-center gap-2 text-white transition-opacity">
              <HiOutlinePhoto className="w-8 h-8" />
              <span className="text-sm font-medium">
                {uploadingThumb ? 'Mengunggah…' : 'Ganti thumbnail'}
              </span>
            </div>
          </button>
          <input
            ref={thumbnailInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleThumbnailChange}
            className="hidden"
          />
          <div className="absolute top-4 right-4">
            <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
          </div>
        </div>

        <div className="p-6">
          {editingMeta ? (
            <div className="space-y-3">
              <Input
                label="Judul"
                value={editForm.title}
                onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
              />
              <div className="space-y-1.5">
                <label className="block text-sm font-semibold text-[var(--text-primary)]">
                  Deskripsi
                </label>
                <textarea
                  value={editForm.description}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                  rows={3}
                  className="w-full px-4 py-2.5 rounded-lg text-sm bg-white text-[var(--text-primary)] border border-[var(--border-default)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 focus:border-[var(--primary)] resize-none"
                />
              </div>
              <div className="flex gap-2">
                <Button size="sm" onClick={handleUpdateCourse} isLoading={savingCourse}>
                  Simpan
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setEditingMeta(false)}>
                  Batal
                </Button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2 mb-2">
                <h1 className="text-xl font-bold text-[var(--text-primary)]">{course.title}</h1>
                <button
                  type="button"
                  onClick={() => setEditingMeta(true)}
                  aria-label="Edit info course"
                  className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <HiOutlinePencil className="w-4 h-4" />
                </button>
              </div>
              <p className="text-sm text-[var(--text-secondary)] mb-4">
                {course.description || 'Belum ada deskripsi.'}
              </p>
              <div className="flex flex-wrap items-center gap-4 text-sm text-[var(--text-muted)]">
                <div className="flex items-center gap-1.5">
                  <HiOutlineBookOpen className="w-4 h-4" />
                  {course.modules?.length ?? 0} module · {totalLessons} lesson
                </div>
                <div className="flex items-center gap-1.5">
                  <HiOutlineUserGroup className="w-4 h-4" />
                  {course._count?.enrollments ?? 0} peserta
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Kurikulum</h2>
        <Button size="sm" onClick={() => setShowModuleModal(true)}>
          <HiOutlinePlusCircle className="w-4 h-4" />
          Tambah module
        </Button>
      </div>

      <div className="space-y-3">
        {course.modules?.length ? (
          course.modules.map((mod) => (
            <Card key={mod.id} padding="sm">
              <div
                onClick={() => toggleModule(mod.id)}
                className="w-full flex items-center justify-between p-3 text-left cursor-pointer"
              >
                <div className="flex items-center gap-2 min-w-0">
                  {expanded.has(mod.id) ? (
                    <HiOutlineChevronDown className="w-4 h-4 text-[var(--text-muted)] flex-shrink-0" />
                  ) : (
                    <HiOutlineChevronRight className="w-4 h-4 text-[var(--text-muted)] flex-shrink-0" />
                  )}
                  <span className="text-sm font-medium truncate">{mod.title}</span>
                  <span className="text-xs text-[var(--text-muted)] flex-shrink-0">
                    ({mod.lessons?.length ?? 0} lesson)
                  </span>
                </div>
                <div
                  className="flex items-center gap-1 flex-shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <ActionIcon
                    onClick={() => handleCreateLesson(mod.id)}
                    title="Tambah lesson"
                    hoverColor="emerald"
                  >
                    <HiOutlinePlusCircle className="w-4 h-4" />
                  </ActionIcon>
                  <ActionIcon
                    onClick={() => {
                      setEditingModuleId(mod.id);
                      setEditModuleTitle(mod.title);
                    }}
                    title="Edit module"
                    hoverColor="primary"
                  >
                    <HiOutlinePencil className="w-4 h-4" />
                  </ActionIcon>
                  <ActionIcon
                    onClick={() => setDeleteModuleId(mod.id)}
                    title="Hapus module"
                    hoverColor="red"
                  >
                    <HiOutlineTrash className="w-4 h-4" />
                  </ActionIcon>
                </div>
              </div>

              {expanded.has(mod.id) && (
                <div className="border-t border-[var(--border-subtle)] mx-3">
                  {mod.lessons?.length ? (
                    mod.lessons.map((lesson) => (
                      <div
                        key={lesson.id}
                        className="flex items-center gap-2.5 py-2.5 px-3 text-sm hover:bg-[var(--bg-elevated)]/30 transition-colors rounded-lg group/lesson"
                      >
                        <span className="text-[var(--text-muted)] shrink-0">
                          {LESSON_ICON[lesson.type]}
                        </span>
                        <Link
                          href={`/dashboard/course/${courseId}/lesson/${lesson.id}`}
                          className="flex-1 min-w-0 text-[var(--text-secondary)] hover:text-[var(--primary)] transition-colors truncate"
                        >
                          {lesson.title}
                        </Link>
                        <div className="flex items-center gap-0.5 opacity-0 group-hover/lesson:opacity-100 transition-opacity shrink-0">
                          <Link
                            href={`/dashboard/course/${courseId}/lesson/${lesson.id}`}
                            className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--primary)] cursor-pointer"
                            title="Edit lesson"
                            aria-label="Edit lesson"
                          >
                            <HiOutlinePencil className="w-3.5 h-3.5" />
                          </Link>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteLessonInfo({ moduleId: mod.id, lessonId: lesson.id })
                            }
                            className="p-1 rounded text-[var(--text-muted)] hover:text-red-400 cursor-pointer"
                            title="Hapus lesson"
                            aria-label="Hapus lesson"
                          >
                            <HiOutlineTrash className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-[var(--text-muted)] py-3 px-3 italic">
                      Belum ada lesson. Tambahkan lesson pertama lewat ikon + di kanan.
                    </p>
                  )}
                </div>
              )}
            </Card>
          ))
        ) : (
          <Card padding="lg">
            <p className="text-center text-[var(--text-muted)]">
              Belum ada module. Tambahkan module pertama untuk mulai menyusun kurikulum.
            </p>
          </Card>
        )}
      </div>

      <Modal
        isOpen={showModuleModal}
        onClose={() => setShowModuleModal(false)}
        title="Tambah module"
        size="sm"
      >
        <div className="space-y-4">
          <Input
            label="Judul module"
            required
            value={moduleForm.title}
            onChange={(e) => setModuleForm({ title: e.target.value })}
          />
          <div className="flex justify-end gap-3 pt-2">
            <Button
              variant="ghost"
              onClick={() => setShowModuleModal(false)}
              disabled={savingModule}
            >
              Batal
            </Button>
            <Button onClick={handleCreateModule} isLoading={savingModule}>
              Tambah
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={!!editingModuleId}
        onClose={() => setEditingModuleId(null)}
        title="Edit module"
        size="sm"
      >
        <div className="space-y-4">
          <Input
            label="Judul module"
            required
            value={editModuleTitle}
            onChange={(e) => setEditModuleTitle(e.target.value)}
          />
          <div className="flex justify-end gap-3 pt-2">
            <Button
              variant="ghost"
              onClick={() => setEditingModuleId(null)}
              disabled={savingEditModule}
            >
              Batal
            </Button>
            <Button onClick={handleUpdateModule} isLoading={savingEditModule}>
              Simpan
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={showPublishModal}
        onClose={() => {
          setShowPublishModal(false);
          setPublishNote('');
        }}
        title={course.status === 'PUBLISHED' ? 'Ajukan update course' : 'Ajukan publikasi course'}
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)]">
            Course <span className="font-semibold">{course.title}</span> akan dikirim ke admin untuk
            ditinjau sebelum {course.status === 'PUBLISHED' ? 'update' : 'publikasi'} diberlakukan.
          </p>
          <div className="space-y-1.5">
            <label
              htmlFor="publish-note"
              className="block text-sm font-semibold text-[var(--text-primary)]"
            >
              Catatan pengajuan <span className="text-red-500">*</span>
            </label>
            <textarea
              id="publish-note"
              value={publishNote}
              onChange={(e) => setPublishNote(e.target.value)}
              placeholder={
                course.status === 'PUBLISHED'
                  ? 'Ringkas perubahan yang kamu lakukan agar admin mudah me-review…'
                  : 'Tulis catatan singkat untuk admin yang akan me-review course ini…'
              }
              rows={4}
              maxLength={500}
              className="w-full px-3 py-2.5 rounded-xl text-sm bg-white text-[var(--text-primary)] placeholder-[var(--text-muted)] border border-[var(--border-default)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 focus:border-[var(--primary)] transition-all resize-none"
            />
            <p className="text-[10px] text-[var(--text-muted)] text-right">
              {publishNote.length}/500
            </p>
          </div>
          <div className="flex justify-end gap-3 pt-1">
            <Button
              variant="ghost"
              onClick={() => {
                setShowPublishModal(false);
                setPublishNote('');
              }}
              disabled={publishing}
            >
              Batal
            </Button>
            <Button
              onClick={handleRequestPublish}
              isLoading={publishing}
              disabled={!publishNote.trim()}
            >
              <HiOutlineCloudArrowUp className="w-4 h-4" />
              Kirim pengajuan
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={!!deleteModuleId}
        onClose={() => setDeleteModuleId(null)}
        title="Hapus module"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)]">
            Semua lesson di dalam module ini ikut terhapus. Tindakan tidak dapat dibatalkan.
          </p>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="ghost" onClick={() => setDeleteModuleId(null)}>
              Batal
            </Button>
            <Button variant="danger" onClick={handleDeleteModule}>
              Hapus module
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={!!deleteLessonInfo}
        onClose={() => setDeleteLessonInfo(null)}
        title="Hapus lesson"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)]">
            Lesson ini akan dihapus permanen dan tidak dapat dikembalikan.
          </p>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="ghost" onClick={() => setDeleteLessonInfo(null)}>
              Batal
            </Button>
            <Button variant="danger" onClick={handleDeleteLesson}>
              Hapus lesson
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

interface ActionIconProps {
  children: React.ReactNode;
  onClick: () => void;
  title: string;
  hoverColor: 'primary' | 'emerald' | 'red';
}

function ActionIcon({ children, onClick, title, hoverColor }: ActionIconProps) {
  const colorClass = {
    primary: 'hover:text-[var(--primary)] hover:bg-[var(--primary)]/10',
    emerald: 'hover:text-emerald-500 hover:bg-emerald-50',
    red: 'hover:text-red-500 hover:bg-red-50',
  }[hoverColor];
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title}
      className={cn(
        'p-1.5 rounded-lg text-[var(--text-muted)] transition-colors cursor-pointer',
        colorClass,
      )}
    >
      {children}
    </button>
  );
}
