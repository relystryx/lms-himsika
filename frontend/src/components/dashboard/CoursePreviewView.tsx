'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  HiOutlineArrowUpTray,
  HiOutlineBookOpen,
  HiOutlineChevronDown,
  HiOutlineChevronRight,
  HiOutlineDocumentText,
  HiOutlinePlayCircle,
  HiOutlineQuestionMarkCircle,
  HiOutlineUserGroup,
} from 'react-icons/hi2';
import toast from 'react-hot-toast';
import Avatar from '@/components/ui/Avatar';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import CourseThumbnail from '@/components/ui/CourseThumbnail';
import Modal from '@/components/ui/Modal';
import { PageLoader } from '@/components/ui/Spinner';
import CourseContributors from './CourseContributors';
import CourseForum from './CourseForum';
import CourseReviewers from './CourseReviewers';
import { apiClient } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { ApiResponse, Course, CourseReviewer, LessonType, User } from '@/types';

const LESSON_ICON: Record<LessonType, React.ReactNode> = {
  CONTENT: <HiOutlineDocumentText className="w-4 h-4" />,
  QUIZ: <HiOutlineQuestionMarkCircle className="w-4 h-4" />,
  SUBMISSION: <HiOutlineArrowUpTray className="w-4 h-4" />,
};

/**
 * Preview detail course (mentor/admin) — semua lesson dapat dibuka tanpa
 * lock progress. Dipakai bersama oleh `/dashboard/mentor/course/[id]` dan
 * `/dashboard/admin/course/[id]` agar tidak duplikasi logic.
 */
export default function CoursePreviewView() {
  const { id } = useParams<{ id: string }>();
  const { user, token } = useAuth();

  const [course, setCourse] = useState<Course | null>(null);
  const [superAdmins, setSuperAdmins] = useState<User[]>([]);
  const [reviewers, setReviewers] = useState<CourseReviewer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const [showApply, setShowApply] = useState(false);
  const [applyReason, setApplyReason] = useState('');
  const [applySubmitting, setApplySubmitting] = useState(false);

  const fetchCourseData = useCallback(async () => {
    if (!token || !id) return;
    try {
      const [courseRes, adminsRes, reviewersRes] = await Promise.all([
        apiClient<ApiResponse<Course>>(`/courses/${id}`, { token }),
        apiClient<ApiResponse<User[]>>('/users/super-admins', { token }),
        apiClient<ApiResponse<CourseReviewer[]>>(`/reviewers/course/${id}`, { token }),
      ]);
      setCourse(courseRes.data ?? null);
      setSuperAdmins(adminsRes.data ?? []);
      setReviewers(reviewersRes.data ?? []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memuat detail course.');
    } finally {
      setIsLoading(false);
    }
  }, [token, id]);

  useEffect(() => {
    fetchCourseData();
  }, [fetchCourseData]);

  const toggleModule = (moduleId: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(moduleId)) next.delete(moduleId);
      else next.add(moduleId);
      return next;
    });
  };

  const handleApply = async () => {
    if (!token || !id || !applyReason.trim()) return;
    setApplySubmitting(true);
    try {
      await apiClient<ApiResponse>(`/reviewers/course/${id}`, {
        method: 'POST',
        token,
        body: JSON.stringify({ reason: applyReason }),
      });
      toast.success('Pengajuan reviewer terkirim.');
      setShowApply(false);
      setApplyReason('');
      fetchCourseData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengirim pengajuan.');
    } finally {
      setApplySubmitting(false);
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

  const userReviewer = user ? reviewers.find((r) => r.userId === user.id) : null;
  const canApplyReviewer = !!(
    user &&
    course.mentorId !== user.id &&
    (!userReviewer || userReviewer.status === 'REJECTED' || userReviewer.status === 'REMOVED') &&
    (user.role === 'MENTOR' || user.role === 'ADMIN')
  );

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="surface-card overflow-hidden animate-slide-up">
        <div className="relative">
          <CourseThumbnail
            thumbnailUrl={course.thumbnail}
            title={course.title}
            className="h-40 sm:h-48 w-full"
            priority
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent pointer-events-none"
            aria-hidden
          />
        </div>

        <div className="p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-5">
            <div className="flex-1">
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

            <div className="sm:text-right flex-shrink-0">
              <div className="px-4 py-2 bg-[var(--primary-light)] text-[var(--primary)] text-sm font-semibold rounded-lg">
                Mode preview
              </div>
            </div>
          </div>
        </div>
      </div>

      <Card padding="lg">
        <h2 className="text-lg font-semibold mb-4 text-[var(--text-primary)]">Kurikulum</h2>
        <div className="space-y-2">
          {course.modules?.length ? (
            course.modules.map((mod) => {
              const isOpen = expanded.has(mod.id);
              return (
                <div
                  key={mod.id}
                  className="rounded-xl border border-[var(--border-subtle)] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => toggleModule(mod.id)}
                    className="w-full flex items-center justify-between p-4 text-left hover:bg-[var(--bg-elevated)]/50 transition-colors cursor-pointer"
                    aria-expanded={isOpen}
                  >
                    <div className="flex items-center gap-3">
                      {isOpen ? (
                        <HiOutlineChevronDown className="w-4 h-4 text-[var(--text-muted)] flex-shrink-0" />
                      ) : (
                        <HiOutlineChevronRight className="w-4 h-4 text-[var(--text-muted)] flex-shrink-0" />
                      )}
                      <div>
                        <p className="text-sm font-medium text-[var(--text-primary)]">
                          {mod.title}
                        </p>
                        <p className="text-xs text-[var(--text-muted)]">
                          {mod.lessons?.length ?? 0} lesson
                        </p>
                      </div>
                    </div>
                  </button>

                  {isOpen && (
                    <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-base)]/30">
                      {mod.lessons?.length ? (
                        mod.lessons.map((lesson) => (
                          <Link
                            key={lesson.id}
                            href={`/course/${id}/lesson/${lesson.id}?preview=true`}
                            className="flex items-center gap-3 px-4 py-3 text-sm transition-colors border-b border-[var(--border-subtle)] last:border-b-0 hover:bg-[var(--bg-elevated)]/30"
                          >
                            <HiOutlinePlayCircle className="w-4 h-4 text-[var(--primary)] flex-shrink-0" />
                            <span className="text-[var(--text-secondary)] flex-1">
                              {lesson.title}
                            </span>
                            <span className="text-[var(--text-muted)]" aria-label={lesson.type}>
                              {LESSON_ICON[lesson.type]}
                            </span>
                          </Link>
                        ))
                      ) : (
                        <p className="px-4 py-3 text-xs text-[var(--text-muted)] italic">
                          Belum ada lesson di module ini.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          ) : (
            <p className="text-sm text-[var(--text-muted)] py-4">
              Belum ada module pada course ini.
            </p>
          )}
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 space-y-6">
          <CourseContributors
            course={course}
            superAdmins={superAdmins.map((a) => ({
              id: a.id,
              name: a.name,
              avatarUrl: a.avatarUrl,
              role: a.role,
            }))}
          />
          <CourseReviewers
            reviewers={reviewers}
            canApply={canApplyReviewer}
            userStatus={userReviewer?.status}
            isOwner={course.mentorId === user?.id}
            onApply={() => setShowApply(true)}
            onRemove={async (reviewerId, reason) => {
              try {
                await apiClient(`/reviewers/${reviewerId}`, {
                  method: 'DELETE',
                  token: token ?? '',
                  body: JSON.stringify({ reason }),
                });
                setReviewers((prev) => prev.filter((r) => r.id !== reviewerId));
              } catch (err) {
                toast.error(err instanceof Error ? err.message : 'Gagal mengeluarkan reviewer');
                throw err;
              }
            }}
          />
        </div>
        <div className="lg:col-span-2">
          <CourseForum courseId={id} />
        </div>
      </div>

      <Modal
        isOpen={showApply}
        onClose={() => {
          setShowApply(false);
          setApplyReason('');
        }}
        title="Ajukan sebagai reviewer"
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)]">
            Jelaskan kenapa kamu cocok menjadi reviewer course ini. Pengajuan akan ditinjau oleh
            mentor pemilik course.
          </p>

          <textarea
            value={applyReason}
            onChange={(e) => setApplyReason(e.target.value)}
            placeholder="Tulis alasan singkat dan referensi pengalamanmu…"
            maxLength={500}
            rows={4}
            className="w-full px-3 py-2.5 rounded-xl text-sm bg-white text-[var(--text-primary)] placeholder-[var(--text-muted)] border border-[var(--border-default)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 focus:border-[var(--primary)] transition-all resize-none"
          />
          <p className="text-xs text-[var(--text-muted)] text-right">{applyReason.length}/500</p>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              variant="ghost"
              onClick={() => {
                setShowApply(false);
                setApplyReason('');
              }}
              disabled={applySubmitting}
            >
              Batal
            </Button>
            <Button
              onClick={handleApply}
              disabled={!applyReason.trim()}
              isLoading={applySubmitting}
            >
              Kirim pengajuan
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
