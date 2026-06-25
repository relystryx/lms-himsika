'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import {
  HiOutlineArrowUpTray,
  HiOutlineBookOpen,
  HiOutlineCheckCircle,
  HiOutlineChevronDown,
  HiOutlineChevronLeft,
  HiOutlineChevronRight,
  HiOutlineClock,
  HiOutlineLockClosed,
  HiOutlinePlayCircle,
  HiOutlineTrophy,
  HiOutlineXCircle,
  HiOutlineXMark,
} from 'react-icons/hi2';
import toast from 'react-hot-toast';
import Modal from '@/components/ui/Modal';
import { PageLoader } from '@/components/ui/Spinner';
import QuizPlayer, { type QuizPlayerResult } from '@/components/quiz/QuizPlayer';
import { apiClient, apiUpload } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { BACKEND_ORIGIN, cn, formatDateID } from '@/lib/utils';
import type {
  ApiResponse,
  Certificate,
  Lesson,
  Progress,
  QuizAttempt,
  QuizData,
  Submission,
  SubmissionConfig,
  SubmissionStatus,
} from '@/types';

const QUIZ_COOLDOWN_SECONDS = 60;

/* ════════════════════════════════════════════════════════════════
   Helper: YouTube embed
   ════════════════════════════════════════════════════════════════ */

/* ════════════════════════════════════════════════════════════════
   Quiz section (student)
   ════════════════════════════════════════════════════════════════ */

interface AttemptDetail {
  questionId: string;
  question: string;
  options: string[];
  selectedIndex: number;
  correctIndex: number;
  isCorrect: boolean;
}

interface QuizSectionProps {
  quizData: QuizData;
  courseId: string;
  lessonId: string;
  courseName: string;
  moduleName: string;
  token: string;
  isPreview: boolean;
  onComplete: () => void;
  onStatusChange: (passed: boolean) => void;
}

function QuizSection({
  quizData,
  courseId,
  lessonId,
  courseName,
  moduleName,
  token,
  isPreview,
  onComplete,
  onStatusChange,
}: QuizSectionProps) {
  const [state, setState] = useState<'rules' | 'loading' | 'playing'>('rules');
  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);
  const [attemptId, setAttemptId] = useState('');
  const [playerQuestions, setPlayerQuestions] = useState<
    { id: string; question: string; options: string[] }[]
  >([]);
  const [playerDuration, setPlayerDuration] = useState(0);
  const [showHistory, setShowHistory] = useState(false);
  const [showStartConfirm, setShowStartConfirm] = useState(false);
  const [cooldownLeft, setCooldownLeft] = useState(0);
  const [expandedAttempt, setExpandedAttempt] = useState<string | null>(null);
  const [attemptDetails, setAttemptDetails] = useState<Record<string, AttemptDetail[]>>({});

  useEffect(() => {
    if (isPreview) return;
    apiClient<ApiResponse<QuizAttempt[]>>(
      `/courses/${courseId}/lessons/${lessonId}/quiz/attempts`,
      { token },
    )
      .then((res) => {
        const data = res.data ?? [];
        setAttempts(data);
        onStatusChange(data.some((a) => a.passed));
      })
      .catch(() => {});
  }, [courseId, lessonId, token, isPreview, onStatusChange]);

  // Cooldown setelah gagal
  useEffect(() => {
    const lastFailed = attempts
      .filter((a) => a.completedAt && !a.passed)
      .sort(
        (a, b) =>
          new Date(b.completedAt as string).getTime() - new Date(a.completedAt as string).getTime(),
      )[0];
    if (!lastFailed) {
      setCooldownLeft(0);
      return;
    }
    const elapsed = (Date.now() - new Date(lastFailed.completedAt as string).getTime()) / 1000;
    const remaining = Math.max(0, QUIZ_COOLDOWN_SECONDS - elapsed);
    if (remaining <= 0) {
      setCooldownLeft(0);
      return;
    }
    setCooldownLeft(Math.ceil(remaining));
    const interval = setInterval(() => {
      setCooldownLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [attempts]);

  const startQuiz = async () => {
    setShowStartConfirm(false);
    setState('loading');

    if (isPreview) {
      const all = quizData.questions ?? [];
      const displayCount = quizData.displayCount ?? all.length;
      const shuffled = [...all].sort(() => Math.random() - 0.5);
      setAttemptId('preview-attempt');
      setPlayerQuestions(shuffled.slice(0, Math.min(displayCount, all.length)));
      setPlayerDuration(quizData.duration ?? 600);
      setState('playing');
      return;
    }

    try {
      const res = await apiClient<
        ApiResponse<{
          attemptId: string;
          duration: number;
          questions: { id: string; question: string; options: string[] }[];
        }>
      >(`/courses/${courseId}/lessons/${lessonId}/quiz/start`, { method: 'POST', token });
      if (res.data) {
        setAttemptId(res.data.attemptId);
        setPlayerQuestions(res.data.questions);
        setPlayerDuration(res.data.duration);
        setState('playing');
      } else {
        setState('rules');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memulai kuis.');
      setState('rules');
    }
  };

  const handleSubmit = async (answers: Record<string, number>): Promise<QuizPlayerResult> => {
    if (isPreview) {
      // Lempar error supaya QuizPlayer fallback ke simulasi lokal
      throw new Error('Mode preview — skor disimulasi lokal.');
    }
    const res = await apiClient<
      ApiResponse<{
        score: number;
        totalQuestions: number;
        correctCount: number;
        passed: boolean;
        passingGrade: number;
        details: AttemptDetail[];
      }>
    >(`/courses/${courseId}/lessons/${lessonId}/quiz/${attemptId}/submit`, {
      method: 'POST',
      token,
      body: JSON.stringify({ answers }),
    });
    const data = res.data!;
    if (data.passed) onComplete();

    // Refresh attempt history
    apiClient<ApiResponse<QuizAttempt[]>>(
      `/courses/${courseId}/lessons/${lessonId}/quiz/attempts`,
      { token },
    )
      .then((r) => setAttempts(r.data ?? []))
      .catch(() => {});

    return {
      score: data.score,
      totalQuestions: data.totalQuestions,
      correctCount: data.correctCount,
      passed: data.passed,
      passingGrade: data.passingGrade,
      details: data.details.map((d) => ({
        questionId: d.questionId,
        question: d.question,
        options: d.options,
        selectedIndex: d.selectedIndex,
        isCorrect: d.isCorrect,
      })),
    };
  };

  const toggleAttemptDetail = async (aId: string) => {
    if (expandedAttempt === aId) {
      setExpandedAttempt(null);
      return;
    }
    setExpandedAttempt(aId);
    if (attemptDetails[aId]) return;
    try {
      const res = await apiClient<ApiResponse<{ details: AttemptDetail[] }>>(
        `/courses/${courseId}/lessons/${lessonId}/quiz/attempts/${aId}`,
        { token },
      );
      if (res.data?.details) {
        setAttemptDetails((prev) => ({ ...prev, [aId]: res.data!.details }));
      }
    } catch {
      /* silent */
    }
  };

  if (state === 'loading') {
    return (
      <div className="text-center py-12">
        <div className="animate-spin w-8 h-8 border-2 border-[var(--primary)] border-t-transparent rounded-full mx-auto mb-3" />
        <p className="text-sm text-slate-500">Mempersiapkan kuis…</p>
      </div>
    );
  }

  if (state === 'playing') {
    return (
      <QuizPlayer
        config={{
          courseName,
          moduleName,
          duration: playerDuration,
          passingGrade: quizData.passingGrade ?? 75,
          questions: playerQuestions,
        }}
        onSubmit={handleSubmit}
        onClose={() => setState('rules')}
        isPreview={isPreview}
      />
    );
  }

  const completed = attempts.filter((a) => a.completedAt);
  const bestScore = completed.length ? Math.max(...completed.map((a) => a.score ?? 0)) : null;

  return (
    <div className="space-y-6">
      {quizData.rules && (
        <div className="lesson-content" dangerouslySetInnerHTML={{ __html: quizData.rules }} />
      )}

      {cooldownLeft > 0 ? (
        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled
            className="px-6 py-2.5 text-sm font-semibold bg-slate-300 text-slate-500 rounded-lg cursor-not-allowed"
          >
            Mulai
          </button>
          <span className="text-sm text-amber-600 font-medium flex items-center gap-1.5">
            <HiOutlineClock className="w-4 h-4" />
            Bisa mengulang dalam {cooldownLeft} detik
          </span>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setShowStartConfirm(true)}
          className="px-6 py-2.5 text-sm font-semibold bg-[var(--primary)] text-white rounded-lg hover:opacity-90 transition-opacity cursor-pointer"
        >
          Mulai
        </button>
      )}

      <Modal
        isOpen={showStartConfirm}
        onClose={() => setShowStartConfirm(false)}
        title="Mulai kuis sekarang?"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)]">
            Kalau kuis selesai dan kamu belum lulus, kamu baru bisa mengulang setelah 1 menit.
          </p>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowStartConfirm(false)}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={startQuiz}
              className="px-4 py-2 text-sm font-semibold rounded-lg bg-[var(--primary)] text-white hover:opacity-90 transition-opacity cursor-pointer"
            >
              Lanjut
            </button>
          </div>
        </div>
      </Modal>

      {completed.length > 0 && (
        <div>
          <button
            type="button"
            onClick={() => setShowHistory((p) => !p)}
            className="flex items-center gap-2 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            aria-expanded={showHistory}
          >
            <HiOutlineClock className="w-4 h-4" />
            Riwayat ({completed.length})
            {bestScore !== null && (
              <>
                <span className="text-slate-300">|</span>
                <span className="text-xs text-slate-500">Nilai tertinggi: {bestScore}%</span>
              </>
            )}
            <HiOutlineChevronDown
              className={cn('w-4 h-4 transition-transform', showHistory && 'rotate-180')}
            />
          </button>
          {showHistory && (
            <div className="mt-3 space-y-2">
              {completed.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => toggleAttemptDetail(a.id)}
                  className={cn(
                    'w-full flex items-center justify-between px-4 py-3 rounded-lg border text-sm cursor-pointer transition-colors',
                    a.passed
                      ? 'border-emerald-200 bg-emerald-50/50 hover:bg-emerald-50'
                      : 'border-red-200 bg-red-50/50 hover:bg-red-50',
                  )}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={cn(
                        'w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white',
                        a.passed ? 'bg-emerald-500' : 'bg-red-500',
                      )}
                    >
                      {a.passed ? '✓' : '✗'}
                    </span>
                    <span className="font-medium text-slate-700">
                      {a.score ?? 0}% ({a.passed ? 'Lulus' : 'Belum lulus'})
                    </span>
                  </div>
                  <span className="text-xs text-slate-400">{formatDateID(a.completedAt!)}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {expandedAttempt &&
        attemptDetails[expandedAttempt] &&
        typeof document !== 'undefined' &&
        createPortal(
          <QuizAttemptDetail
            attempt={completed.find((x) => x.id === expandedAttempt)}
            details={attemptDetails[expandedAttempt]}
            onClose={() => setExpandedAttempt(null)}
          />,
          document.body,
        )}
    </div>
  );
}

interface QuizAttemptDetailProps {
  attempt?: QuizAttempt;
  details: AttemptDetail[];
  onClose: () => void;
}

function QuizAttemptDetail({ attempt, details, onClose }: QuizAttemptDetailProps) {
  if (!attempt) return null;
  const correctCount = details.filter((d) => d.isCorrect).length;
  const passed = attempt.passed;
  const score = attempt.score ?? 0;

  return (
    <div className="fixed inset-0 z-[9999] bg-slate-50 flex flex-col overflow-y-auto">
      <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-4 h-12 flex items-center justify-between shrink-0">
        <span className="text-sm font-semibold text-slate-700">Riwayat kuis</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup"
          className="p-1.5 rounded-lg hover:bg-slate-100 text-[var(--text-muted)] transition-colors cursor-pointer"
        >
          <HiOutlineXMark className="w-4 h-4" />
        </button>
      </div>

      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8 space-y-6 w-full">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-[var(--text-primary)]">Hasil kuis</h2>
          <span className="text-xs text-slate-400">{formatDateID(attempt.completedAt!)}</span>
        </div>

        <div
          className={cn(
            'p-6 rounded-xl border-2',
            passed ? 'border-emerald-200 bg-emerald-50' : 'border-red-200 bg-red-50',
          )}
        >
          <div className="text-center">
            <p className={cn('text-4xl font-bold', passed ? 'text-emerald-600' : 'text-red-600')}>
              {score}%
            </p>
            <p className="text-sm text-slate-600 mt-1">
              {correctCount} dari {details.length} soal benar
            </p>
            <div
              className={cn(
                'inline-flex items-center gap-1.5 mt-3 px-4 py-1.5 rounded-full text-sm font-semibold',
                passed ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700',
              )}
            >
              {passed ? (
                <HiOutlineCheckCircle className="w-4 h-4" />
              ) : (
                <HiOutlineXCircle className="w-4 h-4" />
              )}
              {passed ? 'Lulus' : 'Belum lulus'}
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-[var(--text-secondary)]">Detail jawaban</h3>
          {details.map((d, i) => (
            <div
              key={d.questionId}
              className={cn(
                'p-4 rounded-xl border',
                d.isCorrect ? 'border-emerald-200 bg-emerald-50/50' : 'border-red-200 bg-red-50/50',
              )}
            >
              <div className="flex items-start gap-2">
                <span
                  className={cn(
                    'mt-0.5 w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold shrink-0 text-white',
                    d.isCorrect ? 'bg-emerald-500' : 'bg-red-500',
                  )}
                >
                  {i + 1}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-800">{d.question}</p>
                  <p className="text-xs mt-1 text-slate-500">
                    Jawabanmu:{' '}
                    <span
                      className={cn(
                        'font-semibold',
                        d.isCorrect ? 'text-emerald-600' : 'text-red-600',
                      )}
                    >
                      {d.selectedIndex >= 0 ? d.options[d.selectedIndex] : 'Tidak dijawab'}
                    </span>
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   Submission section (student)
   ════════════════════════════════════════════════════════════════ */

const SUBMISSION_STATUS_LABEL: Record<SubmissionStatus, string> = {
  PENDING: 'Menunggu review',
  REVIEWED: 'Sedang direview',
  ACCEPTED: 'Diterima',
  REJECTED: 'Ditolak',
};

interface SubmissionSectionProps {
  lessonId: string;
  submissionConfig?: SubmissionConfig;
  token: string;
  isPreview: boolean;
  onStatusChange: (accepted: boolean) => void;
}

function SubmissionSection({
  lessonId,
  submissionConfig,
  token,
  isPreview,
  onStatusChange,
}: SubmissionSectionProps) {
  const [file, setFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [submitting, setSubmitting] = useState(false);
  const [history, setHistory] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'pengantar' | 'kriteria' | 'penilaian' | 'lainnya'>(
    'pengantar',
  );
  const [reviewModalId, setReviewModalId] = useState<string | null>(null);

  const intro = submissionConfig?.introduction ?? '';
  const criteria = submissionConfig?.criteria ?? '';
  const grading = submissionConfig?.grading ?? '';
  const other = submissionConfig?.other ?? '';

  const fetchHistory = useCallback(() => {
    if (isPreview) {
      setLoading(false);
      return;
    }
    apiClient<ApiResponse<Submission[]>>(`/submissions/history/${lessonId}`, { token })
      .then((res) => {
        const all = res.data ?? [];
        setHistory(all);
        onStatusChange(all.some((s) => s.status === 'ACCEPTED'));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [isPreview, lessonId, token, onStatusChange]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0] ?? null;
    if (selected && !selected.name.toLowerCase().endsWith('.zip')) {
      toast.error('Hanya file .zip yang diterima.');
      e.target.value = '';
      setFile(null);
      return;
    }
    setFile(selected);
  };

  const sendSubmission = async (endpoint: string) => {
    if (!file) {
      toast.error('Upload file ZIP terlebih dahulu.');
      return;
    }
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('lessonId', lessonId);
      formData.append('submission', file);
      await apiUpload<ApiResponse<Submission>>(endpoint, formData, token);
      setFile(null);
      toast.success('Submission terkirim.');
      fetchHistory();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengirim submission.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="text-center py-12">
        <div className="animate-spin w-8 h-8 border-2 border-[var(--primary)] border-t-transparent rounded-full mx-auto mb-3" />
        <p className="text-sm text-slate-500">Memuat data submission…</p>
      </div>
    );
  }

  const isAccepted = history.some((s) => s.status === 'ACCEPTED');
  const hasActiveSubmission = history.some(
    (s) => s.status === 'PENDING' || s.status === 'REVIEWED',
  );
  const isRejected = !isAccepted && history.some((s) => s.status === 'REJECTED');
  const showUploadForm = !isAccepted && !hasActiveSubmission;

  return (
    <div className="space-y-6">
      <ProgressStepper history={history} isRejected={isRejected} isAccepted={isAccepted} />

      <div>
        <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-3">
          Instruksi submission
        </h3>
        <div className="border border-slate-200 rounded-xl overflow-hidden">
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
                  'flex-1 px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap',
                  activeTab === key
                    ? 'text-[var(--primary)] border-b-2 border-[var(--primary)] bg-white'
                    : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50',
                )}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="p-5 min-h-[120px]">
            <InstructionBody
              tab={activeTab}
              contents={{
                pengantar: intro,
                kriteria: criteria,
                penilaian: grading,
                lainnya: other,
              }}
            />
          </div>
        </div>
      </div>

      {isRejected && (
        <div className="p-4 rounded-xl border border-red-200 bg-red-50">
          <p className="text-xs font-semibold text-red-700 mb-1">Submission sebelumnya ditolak</p>
          <p className="text-xs text-red-600">Upload file baru di bawah untuk mencoba lagi.</p>
        </div>
      )}

      {showUploadForm && !isPreview && (
        <div className="border border-slate-200 rounded-xl p-6 space-y-4">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">Upload submission</h3>

          <div
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const dropped = e.dataTransfer.files?.[0];
              if (dropped && !dropped.name.toLowerCase().endsWith('.zip')) {
                toast.error('Hanya file .zip yang diterima.');
                return;
              }
              if (dropped) setFile(dropped);
            }}
            className={cn(
              'relative flex flex-col items-center justify-center p-8 rounded-xl border-2 border-dashed transition-all cursor-pointer',
              dragOver
                ? 'border-[var(--primary)] bg-[var(--primary-light)]/10'
                : file
                  ? 'border-emerald-300 bg-emerald-50/50'
                  : 'border-slate-300 bg-slate-50 hover:border-slate-400 hover:bg-slate-100/50',
            )}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".zip,application/zip,application/x-zip-compressed"
              onChange={handleFileChange}
              className="hidden"
            />
            {file ? (
              <>
                <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center mb-3">
                  <HiOutlineCheckCircle className="w-5 h-5 text-emerald-600" />
                </div>
                <p className="text-sm font-medium text-[var(--text-primary)]">{file.name}</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  {(file.size / 1024 / 1024).toFixed(2)} MB
                </p>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  className="mt-2 text-xs text-red-500 hover:text-red-700 hover:underline cursor-pointer"
                >
                  Hapus file
                </button>
              </>
            ) : (
              <>
                <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center mb-3">
                  <HiOutlineArrowUpTray className="w-5 h-5 text-slate-500" aria-hidden />
                </div>
                <p className="text-sm font-medium text-[var(--text-primary)]">Upload file</p>
                <p className="text-xs text-slate-400 mt-1">
                  Drag & drop atau klik untuk memilih file ZIP
                </p>
              </>
            )}
          </div>
          <p className="text-xs text-slate-400">Format: ZIP sesuai instruksi submission.</p>
          <button
            type="button"
            onClick={() => sendSubmission(isRejected ? '/submissions/resubmit' : '/submissions')}
            disabled={!file || submitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[var(--primary)] text-white rounded-lg hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
          >
            <HiOutlineArrowUpTray className="w-4 h-4" />
            {submitting ? 'Mengirim…' : isRejected ? 'Kirim ulang' : 'Kirim submission'}
          </button>
        </div>
      )}

      {isPreview && (
        <div className="relative flex flex-col items-center justify-center p-8 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 text-center">
          <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center mb-3">
            <HiOutlineArrowUpTray className="w-5 h-5 text-slate-500" aria-hidden />
          </div>
          <p className="text-sm font-medium text-[var(--text-primary)]">Mode preview</p>
          <p className="text-xs text-slate-400 mt-1">
            Upload submission dinonaktifkan saat preview.
          </p>
        </div>
      )}

      {isAccepted && (
        <div className="p-5 rounded-xl border-2 border-emerald-200 bg-emerald-50 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-emerald-100 flex items-center justify-center mx-auto">
            <HiOutlineCheckCircle className="w-6 h-6 text-emerald-600" aria-hidden />
          </div>
          <div>
            <p className="text-sm font-semibold text-emerald-700">Submission diterima</p>
            <p className="text-xs text-emerald-600 mt-1">Lesson ini sudah selesai.</p>
          </div>
        </div>
      )}

      {history.length > 0 && (
        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3 bg-slate-50 border-b border-slate-200">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">Riwayat submission</h3>
          </div>
          <div className="divide-y divide-slate-100">
            {history.map((attempt, idx) => (
              <SubmissionHistoryRow
                key={attempt.id}
                attempt={attempt}
                idx={history.length - idx}
                onViewReview={() => setReviewModalId(attempt.id)}
              />
            ))}
          </div>
        </div>
      )}

      <Modal
        isOpen={!!reviewModalId}
        onClose={() => setReviewModalId(null)}
        title="Hasil review"
        size="lg"
      >
        <SubmissionReviewDetail
          attempt={history.find((a) => a.id === reviewModalId) ?? null}
          attemptNumber={
            reviewModalId ? history.length - history.findIndex((a) => a.id === reviewModalId) : 0
          }
        />
      </Modal>
    </div>
  );
}

function InstructionBody({
  tab,
  contents,
}: {
  tab: 'pengantar' | 'kriteria' | 'penilaian' | 'lainnya';
  contents: { pengantar: string; kriteria: string; penilaian: string; lainnya: string };
}) {
  const content = contents[tab];
  const label = {
    pengantar: 'pengantar',
    kriteria: 'kriteria',
    penilaian: 'penilaian',
    lainnya: 'lainnya',
  }[tab];
  if (!content) {
    return <p className="text-sm text-slate-400 italic">Belum ada konten {label}.</p>;
  }
  return <div className="lesson-content text-sm" dangerouslySetInnerHTML={{ __html: content }} />;
}

function ProgressStepper({
  history,
  isRejected,
  isAccepted,
}: {
  history: Submission[];
  isRejected: boolean;
  isAccepted: boolean;
}) {
  const steps = ['Upload', 'Review', 'Selesai'];
  const currentStep = isAccepted
    ? 3
    : history.length === 0
      ? 0
      : history.some((s) => s.status === 'REVIEWED' || s.status === 'REJECTED')
        ? 2
        : 1;

  return (
    <div className="flex items-center justify-center gap-0">
      {steps.map((step, i) => {
        const stepNum = i + 1;
        const isCompleted = currentStep >= stepNum;
        const isCurrent = currentStep === i;
        const isErrorStep = isRejected && i === 2;
        return (
          <div key={step} className="flex items-center">
            <div className="flex flex-col items-center">
              <div
                className={cn(
                  'w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors text-white',
                  isErrorStep
                    ? 'bg-red-500'
                    : isCompleted
                      ? 'bg-emerald-500'
                      : isCurrent
                        ? 'bg-[var(--primary)]'
                        : 'bg-slate-200 text-slate-400',
                )}
              >
                {isErrorStep ? '✕' : isCompleted ? '✓' : stepNum}
              </div>
              <span
                className={cn(
                  'text-xs mt-1',
                  isErrorStep
                    ? 'text-red-600 font-medium'
                    : isCompleted
                      ? 'text-emerald-600 font-medium'
                      : 'text-slate-500',
                )}
              >
                {isErrorStep ? 'Ditolak' : step}
              </span>
            </div>
            {i < 2 && (
              <div
                className={cn(
                  'w-16 h-0.5 mx-1 -mt-4',
                  currentStep > i + 1 ? 'bg-emerald-400' : 'bg-slate-200',
                )}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

function SubmissionHistoryRow({
  attempt,
  idx,
  onViewReview,
}: {
  attempt: Submission;
  idx: number;
  onViewReview: () => void;
}) {
  const meta = SUBMISSION_STATUS_LABEL[attempt.status];
  const bgClass =
    attempt.status === 'ACCEPTED'
      ? 'bg-emerald-100 text-emerald-700'
      : attempt.status === 'REJECTED'
        ? 'bg-red-100 text-red-700'
        : attempt.status === 'REVIEWED'
          ? 'bg-blue-100 text-blue-700'
          : 'bg-slate-100 text-slate-600';

  return (
    <div className="p-4 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <div
          className={cn(
            'w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold',
            bgClass,
          )}
        >
          #{idx}
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={cn('text-xs font-semibold px-2 py-0.5 rounded-full', bgClass)}>
              {meta}
            </span>
            {attempt.rating ? (
              <span
                className="text-xs text-amber-500"
                aria-label={`Rating ${attempt.rating} dari 5`}
              >
                {'★'.repeat(attempt.rating)}
                {'☆'.repeat(5 - attempt.rating)}
              </span>
            ) : null}
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            {formatDateID(attempt.createdAt)}
            {attempt.reviewer && ` · Reviewer: ${attempt.reviewer.name}`}
          </p>
        </div>
      </div>
      {(attempt.status === 'ACCEPTED' || attempt.status === 'REJECTED') && (
        <button
          type="button"
          onClick={onViewReview}
          className="text-xs text-[var(--primary)] hover:underline cursor-pointer flex-shrink-0"
        >
          Lihat review
        </button>
      )}
    </div>
  );
}

function SubmissionReviewDetail({
  attempt,
  attemptNumber,
}: {
  attempt: Submission | null;
  attemptNumber: number;
}) {
  if (!attempt) return null;
  return (
    <div className="space-y-6">
      <p className="text-xs text-slate-400">
        Submission #{attemptNumber} · {formatDateID(attempt.createdAt)}
      </p>

      <div className="flex items-center justify-between">
        <span
          className={cn(
            'text-sm font-semibold px-3 py-1 rounded-full',
            attempt.status === 'ACCEPTED'
              ? 'bg-emerald-100 text-emerald-700'
              : 'bg-red-100 text-red-700',
          )}
        >
          {SUBMISSION_STATUS_LABEL[attempt.status]}
        </span>
        {attempt.rating ? (
          <div className="flex gap-0.5">
            {[1, 2, 3, 4, 5].map((star) => (
              <span
                key={star}
                className={cn(
                  'text-xl',
                  star <= (attempt.rating ?? 0) ? 'text-amber-400' : 'text-slate-200',
                )}
              >
                ★
              </span>
            ))}
          </div>
        ) : null}
      </div>

      {attempt.reviewer && (
        <p className="text-sm text-slate-500">
          Direview oleh: <span className="font-medium text-slate-700">{attempt.reviewer.name}</span>
        </p>
      )}

      {attempt.reviewData?.checklist && attempt.reviewData.checklist.length > 0 && (
        <div>
          <p className="text-sm font-semibold text-[var(--text-primary)] mb-3">Checklist</p>
          <div className="space-y-2">
            {attempt.reviewData.checklist.map((c, ci) => (
              <div
                key={ci}
                className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100"
              >
                <span
                  className={cn(
                    'text-base shrink-0 mt-0.5',
                    c.checked ? 'text-emerald-500' : 'text-red-400',
                  )}
                  aria-hidden
                >
                  {c.checked ? '✓' : '✗'}
                </span>
                <div
                  className="text-sm text-slate-700 lesson-content flex-1"
                  dangerouslySetInnerHTML={{ __html: c.item }}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {attempt.reviewData?.notes && (
        <div>
          <p className="text-sm font-semibold text-[var(--text-primary)] mb-2">Catatan reviewer</p>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
            <div
              className="text-sm text-slate-700 lesson-content"
              dangerouslySetInnerHTML={{ __html: attempt.reviewData.notes }}
            />
          </div>
        </div>
      )}

      {!attempt.reviewData && attempt.feedback && (
        <div>
          <p className="text-sm font-semibold text-[var(--text-primary)] mb-2">Feedback</p>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
            <p className="text-sm text-slate-700 whitespace-pre-wrap">{attempt.feedback}</p>
          </div>
        </div>
      )}
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   Main lesson viewer
   ════════════════════════════════════════════════════════════════ */

interface LessonItem {
  id: string;
  title: string;
  completed: boolean;
  type?: string;
  moduleId: string;
}

interface ModuleGroup {
  id: string;
  title: string;
  order: number;
  allCompleted: boolean;
  lessons: LessonItem[];
}

export default function LessonViewerPage() {
  const { id: courseId, lessonId } = useParams<{ id: string; lessonId: string }>();
  const { user, token } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const isPreview = searchParams.get('preview') === 'true' || user?.role !== 'STUDENT';

  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [courseTitle, setCourseTitle] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [completing, setCompleting] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [expandedModules, setExpandedModules] = useState<Set<string>>(new Set());
  const [canProceed, setCanProceed] = useState(false);

  // Pada tablet/mobile, mulai dengan sidebar tertutup agar konten lesson tidak
  // tergencet; di layar besar sidebar tetap terbuka (T3-F1).
  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia('(max-width: 1023px)').matches) {
      setSidebarOpen(false);
    }
  }, []);

  const [showCertModal, setShowCertModal] = useState(false);
  const [userCert, setUserCert] = useState<Certificate | null>(null);
  const [checkingCert, setCheckingCert] = useState(false);

  const fetchData = useCallback(async () => {
    if (!token || !courseId || !lessonId) return;
    try {
      const [lessonRes, progressRes] = await Promise.all([
        apiClient<ApiResponse<Lesson>>(`/courses/${courseId}/modules/0/lessons/${lessonId}`, {
          token,
        }),
        user?.role === 'STUDENT'
          ? apiClient<ApiResponse<Progress>>(`/progress/course/${courseId}`, { token }).catch(
              () => null,
            )
          : Promise.resolve(null),
      ]);

      const lessonData = lessonRes.data ?? null;
      setLesson(lessonData);
      setCourseTitle(lessonData?.module?.course?.title ?? '');
      if (progressRes && 'data' in progressRes) {
        setProgress(progressRes.data ?? null);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memuat lesson.');
    } finally {
      setIsLoading(false);
    }
  }, [token, courseId, lessonId, user]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Auto expand module yang berisi lesson aktif
  useEffect(() => {
    if (!progress) return;
    progress.modules?.forEach((mod) => {
      if (mod.lessons?.some((l) => l.id === lessonId)) {
        setExpandedModules((prev) => new Set([...prev, mod.id]));
      }
    });
  }, [progress, lessonId]);

  const markComplete = useCallback(async (): Promise<boolean> => {
    if (!token || !lessonId || user?.role !== 'STUDENT') return true;
    const currentMod = progress?.modules?.find((m) => m.lessons?.some((l) => l.id === lessonId));
    const alreadyDone = currentMod?.lessons?.find((l) => l.id === lessonId)?.completed;
    if (alreadyDone) return true;
    setCompleting(true);
    try {
      await apiClient<ApiResponse>('/progress/complete', {
        method: 'POST',
        token,
        body: JSON.stringify({ lessonId }),
      });
      await fetchData();
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menandai selesai.';
      if (msg.toLowerCase().includes('sudah')) return true;
      toast.error(msg);
      return false;
    } finally {
      setCompleting(false);
    }
  }, [token, lessonId, user, progress, fetchData]);

  // Default canProceed: CONTENT langsung true, QUIZ / SUBMISSION menunggu callback
  useEffect(() => {
    if (!lesson) return;
    if (isPreview) {
      setCanProceed(true);
      return;
    }
    setCanProceed(lesson.type === 'CONTENT');
  }, [lesson, isPreview]);

  // Bangun struktur navigasi
  const allLessons: LessonItem[] = [];
  progress?.modules?.forEach((mod) => {
    mod.lessons?.forEach((l) => {
      allLessons.push({
        id: l.id,
        title: l.title,
        completed: l.completed ?? false,
        type: l.type,
        moduleId: mod.id,
      });
    });
  });

  const moduleGroups: ModuleGroup[] = (progress?.modules ?? []).map((mod, modIdx) => {
    const lessons = allLessons.filter((l) => l.moduleId === mod.id);
    return {
      id: mod.id,
      title: mod.title,
      order: modIdx,
      allCompleted: lessons.length > 0 && lessons.every((l) => l.completed),
      lessons,
    };
  });

  const currentIndex = allLessons.findIndex((l) => l.id === lessonId);
  const prevLesson = currentIndex > 0 ? allLessons[currentIndex - 1] : null;
  const nextLesson = currentIndex < allLessons.length - 1 ? allLessons[currentIndex + 1] : null;

  const isModuleAccessible = (modIdx: number) => {
    if (modIdx === 0) return true;
    return moduleGroups.slice(0, modIdx).every((m) => m.allCompleted);
  };
  const isLessonAccessible = (modIdx: number, lessonIdx: number) => {
    if (!isModuleAccessible(modIdx)) return false;
    if (lessonIdx === 0) return true;
    return Boolean(moduleGroups[modIdx]?.lessons[lessonIdx - 1]?.completed);
  };

  const handleNext = async () => {
    const ok = await markComplete();
    if (ok && nextLesson) {
      router.push(`/course/${courseId}/lesson/${nextLesson.id}`);
    }
  };

  const handlePrev = () => {
    if (prevLesson) router.push(`/course/${courseId}/lesson/${prevLesson.id}`);
  };

  const handleFinishCourse = async () => {
    if (isPreview) {
      toast.success('Simulasi pengajuan sertifikat berhasil.');
      return;
    }
    setCheckingCert(true);
    try {
      const res = await apiClient<ApiResponse<Certificate>>(`/certificates/check/${courseId}`, {
        method: 'POST',
        token: token!,
      });
      if (res.data) {
        setUserCert(res.data);
        setShowCertModal(true);
        if (res.data.status === 'PENDING') {
          toast.success('Pengajuan sertifikat dikirim.');
        }
      }
    } catch (err) {
      const ok = await markComplete();
      if (ok) {
        try {
          const res2 = await apiClient<ApiResponse<Certificate>>(
            `/certificates/check/${courseId}`,
            { method: 'POST', token: token! },
          );
          toast.success('Course selesai dan sertifikat diajukan.');
          setUserCert(res2.data ?? null);
          setShowCertModal(true);
        } catch (err2) {
          toast.error(err2 instanceof Error ? err2.message : 'Gagal mengajukan sertifikat.');
        }
      } else {
        toast.error(err instanceof Error ? err.message : 'Gagal mengajukan sertifikat.');
      }
    } finally {
      setCheckingCert(false);
    }
  };

  const toggleModule = (id: string) => {
    setExpandedModules((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  if (isLoading) return <PageLoader />;
  if (!lesson) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-50">
        <p className="text-slate-400 text-sm">Lesson tidak ditemukan.</p>
      </div>
    );
  }

  return (
    <div className="bg-slate-50 min-h-screen">
      {/* Top bar */}
      <header className="fixed top-0 left-0 right-0 z-40 h-12 bg-white border-b border-slate-200 flex items-center px-4">
        <Link
          href={`/course/${courseId}`}
          className="flex items-center gap-1.5 text-slate-700 hover:text-[var(--primary)] transition-colors text-sm font-semibold truncate"
          title={courseTitle}
        >
          <HiOutlineChevronLeft className="w-4 h-4 shrink-0" />
          {courseTitle || 'Course'}
        </Link>
      </header>

      {/* Sidebar */}
      <aside
        className={cn(
          'fixed left-0 z-30 top-12 bottom-14 w-72 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 ease-in-out',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="px-4 py-3 border-b border-slate-100 shrink-0">
          <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">
            Progress
          </p>
          {progress ? (
            <>
              <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
                <span>
                  {progress.completedLessons} dari {progress.totalLessons} lesson
                </span>
                <span className="font-semibold text-[var(--primary)]">
                  {Math.round(progress.percentage ?? 0)}%
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[var(--primary)] transition-all duration-500"
                  style={{ width: `${progress.percentage ?? 0}%` }}
                />
              </div>
            </>
          ) : (
            <p className="text-xs text-slate-400">—</p>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto py-2" aria-label="Daftar lesson">
          {moduleGroups.length === 0 ? (
            <p className="px-4 py-6 text-xs text-slate-400">Tidak ada data modul.</p>
          ) : (
            moduleGroups.map((mod, modIdx) => {
              const accessible = isModuleAccessible(modIdx);
              const expanded = expandedModules.has(mod.id);
              return (
                <div key={mod.id} className="mb-0.5">
                  <button
                    type="button"
                    onClick={() => toggleModule(mod.id)}
                    className="w-full flex items-center gap-2 px-4 py-2.5 text-left hover:bg-slate-50 cursor-pointer transition-colors"
                    aria-expanded={expanded}
                  >
                    {mod.allCompleted ? (
                      <HiOutlineCheckCircle className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    ) : (
                      <HiOutlineChevronDown
                        className={cn(
                          'w-3.5 h-3.5 shrink-0 transition-transform duration-150',
                          accessible ? 'text-slate-400' : 'text-slate-300',
                          !expanded && '-rotate-90',
                        )}
                      />
                    )}
                    <span
                      className={cn(
                        'text-xs font-semibold truncate flex-1',
                        accessible ? 'text-slate-600' : 'text-slate-400',
                      )}
                    >
                      {mod.title}
                    </span>
                    {!accessible && (
                      <HiOutlineLockClosed
                        className="w-3 h-3 text-slate-300 shrink-0"
                        aria-hidden
                      />
                    )}
                  </button>

                  {expanded && (
                    <div className="pb-1">
                      {mod.lessons.map((l, li) => {
                        const isActive = l.id === lessonId;
                        const lessonOk = isLessonAccessible(modIdx, li) || user?.role !== 'STUDENT';
                        return (
                          <Link
                            key={l.id}
                            href={lessonOk ? `/course/${courseId}/lesson/${l.id}` : '#'}
                            onClick={(e) => {
                              if (!lessonOk) e.preventDefault();
                            }}
                            className={cn(
                              'flex items-center gap-2.5 pl-9 pr-4 py-2 text-xs transition-all',
                              isActive
                                ? 'bg-[var(--primary-light)] text-[var(--primary)] font-semibold border-r-2 border-[var(--primary)]'
                                : lessonOk
                                  ? 'text-slate-600 hover:bg-slate-50 hover:text-slate-800'
                                  : 'text-slate-400 opacity-50 cursor-not-allowed',
                            )}
                          >
                            {l.completed ? (
                              <HiOutlineCheckCircle className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                            ) : lessonOk ? (
                              <HiOutlinePlayCircle className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                            ) : (
                              <HiOutlineLockClosed className="w-3.5 h-3.5 shrink-0 text-slate-300" />
                            )}
                            <span className="truncate leading-snug">{l.title}</span>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </nav>
      </aside>

      {/* Backdrop overlay untuk layar kecil — sidebar mengambang di atas konten. */}
      {sidebarOpen && (
        <div
          className="fixed inset-x-0 top-12 bottom-14 z-20 bg-black/30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden
        />
      )}

      <button
        type="button"
        onClick={() => setSidebarOpen((v) => !v)}
        aria-label={sidebarOpen ? 'Tutup daftar lesson' : 'Buka daftar lesson'}
        className={cn(
          'fixed z-40 top-1/2 -translate-y-1/2 flex items-center justify-center w-6 h-12 bg-[var(--primary)] border border-[var(--primary)] rounded-r-lg shadow-md hover:opacity-90 transition-all duration-200 cursor-pointer',
          sidebarOpen ? 'left-72' : 'left-0',
        )}
      >
        <HiOutlineChevronLeft
          className={cn(
            'w-3.5 h-3.5 text-white transition-transform duration-200',
            !sidebarOpen && 'rotate-180',
          )}
        />
      </button>

      <main
        className={cn(
          'transition-all duration-200 ease-in-out pt-12 pb-14 min-h-screen',
          // Konten hanya digeser di layar besar; pada tablet/mobile sidebar
          // mengambang sebagai overlay sehingga konten tetap penuh (T3-F1).
          sidebarOpen ? 'lg:pl-72' : 'pl-0',
        )}
      >
        <div className="max-w-3xl mx-auto px-6 py-8 space-y-7">
          <div>
            <p className="text-xs text-slate-400 mb-0.5">{lesson.module?.title}</p>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 leading-snug">
              {lesson.title}
            </h1>
          </div>

          <div className="h-px bg-slate-100" />

          <div>
            {lesson.type === 'QUIZ' && lesson.quizData ? (
              <QuizSection
                quizData={lesson.quizData}
                courseId={courseId}
                lessonId={lessonId}
                courseName={courseTitle || 'Course'}
                moduleName={lesson.module?.title || 'Module'}
                token={token!}
                isPreview={isPreview}
                onComplete={async () => {
                  await markComplete();
                }}
                onStatusChange={(passed) => setCanProceed(passed)}
              />
            ) : lesson.type === 'SUBMISSION' ? (
              <SubmissionSection
                lessonId={lessonId}
                submissionConfig={lesson.submissionConfig}
                token={token!}
                isPreview={isPreview}
                onStatusChange={(accepted) => setCanProceed(accepted)}
              />
            ) : lesson.content ? (
              <div
                className="lesson-content"
                dangerouslySetInnerHTML={{ __html: lesson.content }}
              />
            ) : (
              <div className="text-center py-16">
                <HiOutlineBookOpen className="w-10 h-10 text-slate-300 mx-auto mb-3" aria-hidden />
                <p className="text-sm text-slate-400">Konten lesson belum tersedia.</p>
              </div>
            )}
          </div>
        </div>
      </main>

      <nav className="fixed bottom-0 left-0 right-0 z-40 h-14 bg-white border-t border-slate-200 flex items-center justify-between px-3 sm:px-4 gap-2 sm:gap-4">
        {prevLesson ? (
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Lesson sebelumnya"
            className="inline-flex shrink-0 items-center gap-1.5 px-2.5 sm:px-3 py-2 text-sm font-medium text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer"
          >
            <HiOutlineChevronLeft className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">Sebelumnya</span>
          </button>
        ) : (
          <div className="w-9 shrink-0" aria-hidden />
        )}

        <span className="flex-1 min-w-0 text-xs text-slate-400 text-center truncate px-1 select-none leading-snug">
          {lesson.title}
        </span>

        {nextLesson ? (
          <button
            type="button"
            onClick={handleNext}
            disabled={completing || !canProceed}
            aria-label="Lesson selanjutnya"
            className="inline-flex shrink-0 items-center gap-1.5 px-2.5 sm:px-3 py-2 text-sm font-semibold text-white bg-[var(--primary)] rounded-lg hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer"
          >
            <span className="hidden sm:inline">{completing ? 'Menyimpan…' : 'Selanjutnya'}</span>
            <HiOutlineChevronRight className="w-4 h-4 shrink-0" />
          </button>
        ) : (
          <button
            type="button"
            onClick={handleFinishCourse}
            disabled={completing || checkingCert || !canProceed}
            aria-label="Ajukan sertifikat"
            className="inline-flex shrink-0 items-center gap-1.5 px-2.5 sm:px-3 py-2 text-sm font-semibold text-white bg-amber-500 rounded-lg hover:bg-amber-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer shadow-sm"
          >
            <HiOutlineTrophy className="w-4 h-4 shrink-0" />
            <span>{completing || checkingCert ? 'Memproses…' : 'Sertifikat'}</span>
          </button>
        )}
      </nav>

      <Modal
        isOpen={showCertModal}
        onClose={() => setShowCertModal(false)}
        title="Status sertifikat"
        size="sm"
      >
        <div className="space-y-6 py-2">
          <div className="flex flex-col items-center text-center space-y-3">
            <div className="w-16 h-16 rounded-full bg-amber-100 flex items-center justify-center">
              <HiOutlineTrophy className="w-8 h-8 text-amber-600" aria-hidden />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-800">
                {userCert?.status === 'SENT' ? 'Sertifikat tersedia' : 'Pengajuan terkirim'}
              </h3>
              <p className="text-sm text-slate-500 mt-1">
                {userCert?.status === 'SENT'
                  ? 'Sertifikatmu sudah diterbitkan dan siap diunduh.'
                  : 'Sertifikatmu sedang ditinjau admin.'}
              </p>
            </div>
          </div>

          <div className="bg-slate-50 rounded-xl p-4 space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Course</span>
              <span className="font-semibold text-slate-800 text-right">{courseTitle}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Status</span>
              <span
                className={cn(
                  'font-bold',
                  userCert?.status === 'SENT' ? 'text-emerald-600' : 'text-amber-600',
                )}
              >
                {userCert?.status === 'SENT' ? 'Tersedia' : 'Menunggu'}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            {userCert?.status === 'SENT' && userCert.fileUrl && (
              <a
                href={`${BACKEND_ORIGIN}${userCert.fileUrl}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 transition-colors shadow-sm"
              >
                <HiOutlineArrowUpTray className="w-4 h-4 rotate-180" />
                Unduh sertifikat (PDF)
              </a>
            )}
            <button
              type="button"
              onClick={() => setShowCertModal(false)}
              className="w-full px-4 py-2 text-sm font-semibold text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
