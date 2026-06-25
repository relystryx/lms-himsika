'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  HiOutlineBookOpen,
  HiOutlinePencilSquare,
  HiOutlinePhoto,
  HiOutlinePlusCircle,
  HiOutlineTrash,
  HiOutlineUserGroup,
  HiOutlineXMark,
} from 'react-icons/hi2';
import toast from 'react-hot-toast';
import Badge, { type BadgeVariant } from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import CourseThumbnail from '@/components/ui/CourseThumbnail';
import EmptyState from '@/components/ui/EmptyState';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import { PageLoader } from '@/components/ui/Spinner';
import { apiClient, apiUpload } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { ApiResponse, Course, CourseStatus } from '@/types';

const MAX_THUMBNAIL_BYTES = 2 * 1024 * 1024;
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const STATUS_META: Record<CourseStatus, { variant: BadgeVariant; label: string }> = {
  DRAFT: { variant: 'warning', label: 'Draft' },
  PENDING: { variant: 'info', label: 'Menunggu review' },
  UPDATE: { variant: 'info', label: 'Menunggu approval update' },
  PUBLISHED: { variant: 'success', label: 'Terpublikasi' },
  ARCHIVED: { variant: 'default', label: 'Arsip' },
};

/**
 * Halaman "Course Saya" — dipakai bersama oleh mentor dan admin.
 * Logic create/edit/hapus course identik untuk kedua role.
 */
export default function MyCoursesView() {
  const { user, token } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createForm, setCreateForm] = useState({ title: '', description: '' });
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [thumbnailPreview, setThumbnailPreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [confirmDelete, setConfirmDelete] = useState<Course | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchCourses = useCallback(async () => {
    if (!token || !user) return;
    try {
      const res = await apiClient<ApiResponse<Course[]>>('/courses', { token });
      setCourses(
        (res.data ?? []).filter(
          (c) =>
            c.mentorId === user.id || c.contributors?.some((contrib) => contrib.userId === user.id),
        ),
      );
    } catch {
      toast.error('Gagal memuat course.');
    } finally {
      setIsLoading(false);
    }
  }, [token, user]);

  useEffect(() => {
    fetchCourses();
  }, [fetchCourses]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_THUMBNAIL_BYTES) {
      toast.error('Ukuran file maksimal 2 MB.');
      return;
    }
    if (!ACCEPTED_TYPES.includes(file.type)) {
      toast.error('Format harus JPG, PNG, atau WebP.');
      return;
    }
    setThumbnailFile(file);
    setThumbnailPreview(URL.createObjectURL(file));
  };

  const clearThumbnail = () => {
    setThumbnailFile(null);
    if (thumbnailPreview) URL.revokeObjectURL(thumbnailPreview);
    setThumbnailPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleCreate = async () => {
    if (!token) return;
    if (!createForm.title.trim()) {
      toast.error('Judul course wajib diisi.');
      return;
    }
    if (!thumbnailFile) {
      toast.error('Thumbnail wajib diupload.');
      return;
    }
    setCreating(true);
    try {
      const formData = new FormData();
      formData.append('title', createForm.title);
      if (createForm.description.trim()) formData.append('description', createForm.description);
      formData.append('thumbnail', thumbnailFile);

      await apiUpload<ApiResponse<Course>>('/courses', formData, token);
      toast.success('Course berhasil dibuat.');
      setShowCreate(false);
      setCreateForm({ title: '', description: '' });
      clearThumbnail();
      fetchCourses();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal membuat course.');
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete || !token) return;
    setDeleting(true);
    try {
      await apiClient<ApiResponse>(`/courses/${confirmDelete.id}`, { method: 'DELETE', token });
      toast.success('Course dihapus.');
      setConfirmDelete(null);
      fetchCourses();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menghapus course.');
    } finally {
      setDeleting(false);
    }
  };

  const handleRestore = async (courseId: string) => {
    if (!token) return;
    try {
      await apiClient(`/courses/${courseId}/status`, {
        method: 'PATCH',
        token,
        body: JSON.stringify({ status: 'DRAFT' }),
      });
      toast.success('Course dikembalikan ke draft.');
      fetchCourses();
    } catch {
      toast.error('Gagal mengembalikan course.');
    }
  };

  if (isLoading) return <PageLoader />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 animate-slide-up">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Course saya</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            {courses.length} course yang kamu kelola.
          </p>
        </div>
        <Button onClick={() => setShowCreate(true)}>
          <HiOutlinePlusCircle className="w-4 h-4" /> Buat course
        </Button>
      </div>

      {courses.length === 0 ? (
        <EmptyState
          icon={<HiOutlineBookOpen className="w-8 h-8" />}
          title="Belum ada course"
          description="Buat course pertamamu dan mulai berbagi ilmu dengan LMS HIMSIKA."
        />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 stagger-children">
          {courses.map((course) => (
            <article
              key={course.id}
              className="h-full flex flex-col rounded-xl bg-white border border-[var(--border-subtle)] shadow-[var(--shadow-sm)] hover:shadow-[var(--shadow-md)] hover:-translate-y-1 transition-all duration-200 overflow-hidden group"
            >
              <Link href={`/dashboard/course/${course.id}`}>
                <CourseThumbnail
                  thumbnailUrl={course.thumbnail}
                  title={course.title}
                  className="w-full"
                  style={{ aspectRatio: '16 / 9' }}
                />
              </Link>

              <div className="flex-1 flex flex-col p-4 gap-2">
                <div className="flex items-start justify-between gap-2">
                  <Link href={`/dashboard/course/${course.id}`} className="flex-1 min-w-0">
                    <h3 className="text-sm font-semibold text-[var(--text-primary)] truncate group-hover:text-[var(--primary)] transition-colors leading-snug cursor-pointer">
                      {course.title}
                    </h3>
                  </Link>
                  <Badge variant={STATUS_META[course.status].variant}>
                    {STATUS_META[course.status].label}
                  </Badge>
                </div>
                <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                  {course.description || 'Belum ada deskripsi.'}
                </p>
              </div>

              <div className="flex items-center justify-between px-4 py-3 border-t border-[var(--border-subtle)] bg-[var(--bg-base)]/50 gap-2">
                <div className="flex items-center gap-3 text-xs text-[var(--text-muted)]">
                  <span className="flex items-center gap-1">
                    <HiOutlineBookOpen className="w-3.5 h-3.5" />
                    {course._count?.modules ?? 0} module
                  </span>
                  <span className="flex items-center gap-1">
                    <HiOutlineUserGroup className="w-3.5 h-3.5" />
                    {course._count?.enrollments ?? 0} peserta
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  {course.status === 'DRAFT' && (
                    <>
                      <Link href={`/dashboard/course/${course.id}`}>
                        <button
                          type="button"
                          className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--primary)] hover:bg-[var(--primary-light)] transition-colors cursor-pointer"
                          title="Edit course"
                          aria-label="Edit course"
                        >
                          <HiOutlinePencilSquare className="w-4 h-4" />
                        </button>
                      </Link>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(course)}
                        className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-500 hover:bg-red-50 transition-colors cursor-pointer"
                        title="Hapus course"
                        aria-label="Hapus course"
                      >
                        <HiOutlineTrash className="w-4 h-4" />
                      </button>
                    </>
                  )}
                  {course.status === 'ARCHIVED' && (
                    <>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => handleRestore(course.id)}
                      >
                        Ke draft
                      </Button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(course)}
                        className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-500 hover:bg-red-50 transition-colors cursor-pointer"
                        title="Hapus permanen"
                        aria-label="Hapus permanen"
                      >
                        <HiOutlineTrash className="w-4 h-4" />
                      </button>
                    </>
                  )}
                  {(course.status === 'PENDING' || course.status === 'UPDATE') && (
                    <span className="text-xs text-[var(--text-muted)] italic">Menunggu review</span>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        isOpen={showCreate}
        onClose={() => {
          setShowCreate(false);
          clearThumbnail();
        }}
        title="Buat course baru"
        size="lg"
      >
        <div className="space-y-4">
          <Input
            label="Judul course"
            required
            value={createForm.title}
            onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })}
            placeholder="Contoh: Dasar pemrograman web"
          />

          <div className="space-y-1.5">
            <label
              htmlFor="course-description"
              className="block text-sm font-semibold text-[var(--text-primary)]"
            >
              Deskripsi
            </label>
            <textarea
              id="course-description"
              value={createForm.description}
              onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
              rows={3}
              placeholder="Jelaskan singkat tentang course ini…"
              className="w-full px-4 py-2.5 rounded-lg text-sm bg-white text-[var(--text-primary)] border border-[var(--border-default)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 focus:border-[var(--primary)] resize-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-semibold text-[var(--text-primary)]">
              Thumbnail
            </label>

            {thumbnailPreview ? (
              <div className="relative w-full aspect-video rounded-xl overflow-hidden border border-[var(--border-default)]">
                <Image
                  src={thumbnailPreview}
                  alt="Preview thumbnail"
                  fill
                  className="object-cover"
                  unoptimized
                />
                <button
                  type="button"
                  onClick={clearThumbnail}
                  aria-label="Hapus thumbnail"
                  className="absolute top-2 right-2 p-1.5 rounded-full bg-black/50 text-white hover:bg-black/70 transition-colors cursor-pointer"
                >
                  <HiOutlineXMark className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full h-40 rounded-xl border-2 border-dashed border-[var(--border-default)] hover:border-[var(--primary)] flex flex-col items-center justify-center gap-2 text-[var(--text-muted)] hover:text-[var(--primary)] transition-all cursor-pointer group"
              >
                <div className="w-12 h-12 rounded-full bg-[var(--bg-elevated)] flex items-center justify-center group-hover:bg-[var(--primary-light)] transition-colors">
                  <HiOutlinePhoto className="w-6 h-6" />
                </div>
                <span className="text-sm font-medium">Upload thumbnail</span>
                <span className="text-xs max-w-[260px] text-center">
                  Rekomendasi rasio 16:9. Format JPG, PNG, atau WebP. Maks 2 MB.
                </span>
              </button>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button
              variant="ghost"
              onClick={() => {
                setShowCreate(false);
                clearThumbnail();
              }}
              disabled={creating}
            >
              Batal
            </Button>
            <Button onClick={handleCreate} isLoading={creating}>
              Buat course
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        title="Hapus course"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)]">
            Course <span className="font-semibold">{confirmDelete?.title}</span> akan dihapus
            permanen dan tidak dapat dipulihkan.
          </p>
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setConfirmDelete(null)} disabled={deleting}>
              Batal
            </Button>
            <Button variant="danger" onClick={handleDelete} isLoading={deleting}>
              Hapus
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
