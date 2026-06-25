'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  HiOutlineArrowUpTray,
  HiOutlineBookOpen,
  HiOutlineCheckCircle,
  HiOutlineChevronDown,
  HiOutlineChevronRight,
  HiOutlineDocumentText,
  HiOutlineLockClosed,
  HiOutlinePlayCircle,
  HiOutlineQuestionMarkCircle,
  HiOutlineUserGroup,
} from 'react-icons/hi2';
import toast from 'react-hot-toast';
import Avatar from '@/components/ui/Avatar';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import CourseThumbnail from '@/components/ui/CourseThumbnail';
import LeaveRequestModal from '@/components/ui/LeaveRequestModal';
import Modal from '@/components/ui/Modal';
import { PageLoader } from '@/components/ui/Spinner';
import CourseContributors from '@/components/dashboard/CourseContributors';
import CourseForum from '@/components/dashboard/CourseForum';
import CourseReviewers from '@/components/dashboard/CourseReviewers';
import { apiClient } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type {
  ApiResponse,
  Course,
  CourseReviewer,
  Enrollment,
  LessonType,
  Progress,
  User,
} from '@/types';

const LESSON_ICON: Record<LessonType, React.ReactNode> = {
  CONTENT: <HiOutlineDocumentText className="w-4 h-4" />,
  QUIZ: <HiOutlineQuestionMarkCircle className="w-4 h-4" />,
  SUBMISSION: <HiOutlineArrowUpTray className="w-4 h-4" />,
};

type LessonStatus = 'completed' | 'active' | 'locked';

export default function CourseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, token } = useAuth();

  const [course, setCourse] = useState<Course | null>(null);
  const [superAdmins, setSuperAdmins] = useState<User[]>([]);
  const [reviewers, setReviewers] = useState<CourseReviewer[]>([]);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [enrolling, setEnrolling] = useState(false);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [showApplyModal, setShowApplyModal] = useState(false);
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

      if (user?.role === 'STUDENT') {
        try {
          const enrollRes = await apiClient<ApiResponse<Enrollment[]>>('/enrollments/my', {
            token,
          });
          const myEnroll = enrollRes.data?.find((e) => e.course.id === id);
          if (myEnroll) {
            setIsEnrolled(true);
            const progRes = await apiClient<ApiResponse<Progress>>(`/progress/course/${id}`, {
              token,
            });
            setProgress(progRes.data ?? null);
          }
        } catch {
          /* user belum enroll */
        }
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memuat course.');
    } finally {
      setIsLoading(false);
    }
  }, [token, id, user]);

  useEffect(() => {
    fetchCourseData();
  }, [fetchCourseData]);

  const handleEnroll = async () => {
    if (!token || !id) return;
    setEnrolling(true);
    try {
      await apiClient<ApiResponse>('/enrollments', {
        method: 'POST',
        token,
        body: JSON.stringify({ courseId: id }),
      });
      setIsEnrolled(true);
      const progRes = await apiClient<ApiResponse<Progress>>(`/progress/course/${id}`, { token });
      setProgress(progRes.data ?? null);
      toast.success('Selamat belajar di course ini!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mendaftar course.');
    } finally {
      setEnrolling(false);
    }
  };

  const handleLeaveRequest = async (reason: string) => {
    if (!token || !id) return;
    try {
      await apiClient<ApiResponse>(`/enrollments/${id}/leave`, {
        method: 'POST',
        token,
        body: JSON.stringify({ leaveReason: reason }),
      });
      toast.success('Pengajuan keluar dikirim ke mentor.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengirim pengajuan keluar.');
    }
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
      setShowApplyModal(false);
      setApplyReason('');
      fetchCourseData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengirim pengajuan.');
    } finally {
      setApplySubmitting(false);
    }
  };

  const toggleModule = (moduleId: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(moduleId)) next.delete(moduleId);
      else next.add(moduleId);
      return next;
    });
  };

  /** Module dianggap selesai bila semua lesson di dalamnya selesai. */
  const isModuleCompleted = (moduleId: string): boolean => {
    const mod = progress?.modules.find((m) => m.id === moduleId);
    if (!mod) return false;
    return mod.lessons.every((l) => l.completed);
  };

  /** Lesson dapat dibuka bila modulnya tidak terkunci dan lesson sebelumnya selesai. */
  const isLessonAccessible = (moduleId: string, lessonId: string): boolean => {
    if (!isEnrolled || !progress) return false;
    const modules = progress.modules;
    const moduleIndex = modules.findIndex((m) => m.id === moduleId);
    if (moduleIndex < 0) return false;
    for (let i = 0; i < moduleIndex; i++) {
      if (!isModuleCompleted(modules[i].id)) return false;
    }
    const mod = modules[moduleIndex];
    const lessonIndex = mod.lessons.findIndex((l) => l.id === lessonId);
    if (lessonIndex === 0) return true;
    return Boolean(mod.lessons[lessonIndex - 1]?.completed);
  };

  const getLessonStatus = (moduleId: string, lessonId: string): LessonStatus => {
    if (!progress) return 'locked';
    const mod = progress.modules.find((m) => m.id === moduleId);
    const lesson = mod?.lessons.find((l) => l.id === lessonId);
    if (!lesson) return 'locked';
    if (lesson.completed) return 'completed';
    return isLessonAccessible(moduleId, lessonId) ? 'active' : 'locked';
  };

  const getModuleCompletion = (moduleId: string) => {
    const mod = progress?.modules.find((m) => m.id === moduleId);
    if (!mod) return { completed: 0, total: 0 };
    return {
      completed: mod.lessons.filter((l) => l.completed).length,
      total: mod.lessons.length,
    };
  };

  const userReviewer = user ? reviewers.find((r) => r.userId === user.id) : null;
  const canApplyReviewer = !!(
    user &&
    course &&
    course.mentorId !== user.id &&
    (!userReviewer || userReviewer.status === 'REJECTED' || userReviewer.status === 'REMOVED') &&
    (user.role === 'MENTOR' || user.role === 'ADMIN')
  );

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
  const progressPercentage = progress?.percentage ?? 0;
  const isStudent = user?.role === 'STUDENT';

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

            {isStudent && (
              <div className="sm:text-right space-y-3 flex-shrink-0">
                {isEnrolled ? (
                  <>
                    <div className="text-sm text-[var(--primary)] font-semibold">
                      Progress: {progressPercentage}%
                    </div>
                    <div className="w-full sm:w-48 h-2 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[var(--primary)] transition-all duration-500"
                        style={{ width: `${progressPercentage}%` }}
                      />
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowLeaveModal(true)}
                      className="text-red-500 hover:text-red-600"
                    >
                      Ajukan keluar course
                    </Button>
                  </>
                ) : (
                  <Button onClick={handleEnroll} isLoading={enrolling} size="lg">
                    Mulai belajar
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <Card padding="lg">
        <h2 className="text-lg font-semibold mb-4 text-[var(--text-primary)]">Kurikulum</h2>
        <div className="space-y-2">
          {course.modules?.length ? (
            course.modules.map((mod, modIdx) => {
              const completion = getModuleCompletion(mod.id);
              const prevModCompleted =
                modIdx === 0 || isModuleCompleted(course.modules![modIdx - 1].id);
              const isModLocked = isEnrolled && !prevModCompleted && modIdx > 0;
              const isOpen = expanded.has(mod.id);

              return (
                <div
                  key={mod.id}
                  className={`rounded-xl border border-[var(--border-subtle)] overflow-hidden ${
                    isModLocked ? 'opacity-60' : ''
                  }`}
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
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium text-[var(--text-primary)]">
                            {mod.title}
                          </p>
                          {isModLocked && (
                            <HiOutlineLockClosed
                              className="w-3.5 h-3.5 text-[var(--text-muted)]"
                              aria-hidden
                            />
                          )}
                          {isEnrolled && isModuleCompleted(mod.id) && (
                            <HiOutlineCheckCircle
                              className="w-4 h-4 text-emerald-500"
                              aria-hidden
                            />
                          )}
                        </div>
                        <p className="text-xs text-[var(--text-muted)]">
                          {mod.lessons?.length ?? 0} lesson
                          {isEnrolled && ` · ${completion.completed}/${completion.total} selesai`}
                        </p>
                      </div>
                    </div>
                  </button>

                  {isOpen && (
                    <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-base)]/30">
                      {mod.lessons?.length ? (
                        mod.lessons.map((lesson) => {
                          const status = isEnrolled ? getLessonStatus(mod.id, lesson.id) : 'locked';
                          const canClick =
                            (isEnrolled && status !== 'locked') || user?.role !== 'STUDENT';
                          return (
                            <Link
                              key={lesson.id}
                              href={canClick ? `/course/${id}/lesson/${lesson.id}` : '#'}
                              className={`flex items-center gap-3 px-4 py-3 text-sm transition-colors border-b border-[var(--border-subtle)] last:border-b-0 ${
                                canClick
                                  ? 'hover:bg-[var(--bg-elevated)]/30'
                                  : 'opacity-50 cursor-not-allowed'
                              }`}
                              onClick={(e) => !canClick && e.preventDefault()}
                            >
                              {status === 'completed' ? (
                                <HiOutlineCheckCircle className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                              ) : status === 'active' || !isStudent ? (
                                <HiOutlinePlayCircle className="w-4 h-4 text-[var(--primary)] flex-shrink-0" />
                              ) : (
                                <HiOutlineLockClosed className="w-4 h-4 text-[var(--text-muted)] flex-shrink-0" />
                              )}
                              <span className="text-[var(--text-secondary)] flex-1">
                                {lesson.title}
                              </span>
                              <span className="text-[var(--text-muted)]" aria-label={lesson.type}>
                                {LESSON_ICON[lesson.type]}
                              </span>
                            </Link>
                          );
                        })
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
            <p className="text-sm text-[var(--text-muted)] py-4">Belum ada module di course ini.</p>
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
            onApply={() => setShowApplyModal(true)}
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

      <LeaveRequestModal
        isOpen={showLeaveModal}
        onClose={() => setShowLeaveModal(false)}
        onSubmit={handleLeaveRequest}
        courseTitle={course.title}
      />

      <Modal
        isOpen={showApplyModal}
        onClose={() => {
          setShowApplyModal(false);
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
            placeholder="Tulis alasan singkat…"
            maxLength={500}
            rows={4}
            className="w-full px-3 py-2.5 rounded-xl text-sm bg-white text-[var(--text-primary)] placeholder-[var(--text-muted)] border border-[var(--border-default)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 focus:border-[var(--primary)] transition-all resize-none"
          />
          <p className="text-xs text-[var(--text-muted)] text-right">{applyReason.length}/500</p>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              variant="ghost"
              onClick={() => {
                setShowApplyModal(false);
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
