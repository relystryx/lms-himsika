'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  HiOutlineCheckCircle,
  HiOutlineChevronLeft,
  HiOutlineChevronRight,
  HiOutlineClock,
  HiOutlineXCircle,
  HiOutlineXMark,
} from 'react-icons/hi2';
import { cn } from '@/lib/utils';

/* ─────────── Types ─────────── */

interface QuizPlayerQuestion {
  id: string;
  question: string;
  options: string[];
  /** Hanya hadir di mode preview mentor (untuk hitung skor lokal). */
  correctIndex?: number;
}

interface QuizPlayerConfig {
  courseName: string;
  moduleName: string;
  /** Durasi dalam detik. 0 = tanpa batas waktu. */
  duration: number;
  passingGrade: number;
  questions: QuizPlayerQuestion[];
}

export interface QuizPlayerResult {
  score: number;
  totalQuestions: number;
  correctCount: number;
  passed: boolean;
  passingGrade: number;
  details: {
    questionId: string;
    question: string;
    options: string[];
    selectedIndex: number;
    isCorrect: boolean;
  }[];
}

interface QuizPlayerProps {
  config: QuizPlayerConfig;
  onSubmit: (answers: Record<string, number>) => Promise<QuizPlayerResult>;
  onClose: () => void;
  /** Mode preview untuk mentor — tidak menyimpan ke backend. */
  isPreview?: boolean;
}

/** Acak array (Fisher–Yates, immutable). */
function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

/**
 * Quiz player full-screen lewat Portal.
 * Mengacak urutan opsi tiap soal supaya jawaban tidak hafal posisi.
 */
export default function QuizPlayer({ config, onSubmit, onClose, isPreview }: QuizPlayerProps) {
  const { courseName, moduleName, duration, passingGrade, questions } = config;

  const shuffledQuestions = useMemo(
    () =>
      questions.map((q) => {
        const indices = q.options.map((_, i) => i);
        const shuffledIndices = shuffle(indices);
        return {
          ...q,
          shuffledOptions: shuffledIndices.map((i) => q.options[i]),
          indexMap: shuffledIndices,
        };
      }),
    [questions],
  );

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [timeLeft, setTimeLeft] = useState(duration);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<QuizPlayerResult | null>(null);
  const [showFinishConfirm, setShowFinishConfirm] = useState(false);
  const submittedRef = useRef(false);

  const totalQ = shuffledQuestions.length;
  const currentQ = shuffledQuestions[currentIndex];
  const answeredCount = Object.keys(answers).length;
  const allAnswered = answeredCount === totalQ;

  const doSubmit = useCallback(async () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setSubmitting(true);
    setShowFinishConfirm(false);
    try {
      const res = await onSubmit(answers);
      setResult(res);
    } catch {
      if (isPreview) {
        // Mode preview: hitung skor lokal pakai correctIndex
        let correct = 0;
        const details = shuffledQuestions.map((q) => {
          const selected = answers[q.id] ?? -1;
          const isCorrect = q.correctIndex !== undefined && selected === q.correctIndex;
          if (isCorrect) correct++;
          return {
            questionId: q.id,
            question: q.question,
            options: q.options,
            selectedIndex: selected,
            isCorrect,
          };
        });
        const score = totalQ > 0 ? Math.round((correct / totalQ) * 100) : 0;
        setResult({
          score,
          totalQuestions: totalQ,
          correctCount: correct,
          passed: score >= passingGrade,
          passingGrade,
          details,
        });
      } else {
        submittedRef.current = false;
      }
    } finally {
      setSubmitting(false);
    }
  }, [answers, onSubmit, isPreview, shuffledQuestions, totalQ, passingGrade]);

  // Lock scroll body + auto-submit jika user menutup tab
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (submittedRef.current) return;
      onSubmit(answers).catch(() => {});
      submittedRef.current = true;
      e.preventDefault();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [answers, onSubmit]);

  // Timer hitung mundur
  useEffect(() => {
    if (result || !duration) return;
    const interval = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          doSubmit();
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [result, duration, doSubmit]);

  const selectAnswer = useCallback(
    (displayIndex: number) => {
      if (result) return;
      const originalIndex = currentQ.indexMap[displayIndex];
      setAnswers((prev) => ({ ...prev, [currentQ.id]: originalIndex }));
    },
    [currentQ, result],
  );

  /* ─────────── Renderer per state ─────────── */

  const renderResult = (r: QuizPlayerResult) => (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <h2 className="text-lg font-bold text-[var(--text-primary)]">Hasil kuis</h2>

      <div
        className={cn(
          'p-6 rounded-xl border-2',
          r.passed ? 'border-emerald-200 bg-emerald-50' : 'border-red-200 bg-red-50',
        )}
      >
        <div className="text-center">
          <p className={cn('text-4xl font-bold', r.passed ? 'text-emerald-600' : 'text-red-600')}>
            {r.score}%
          </p>
          <p className="text-sm text-slate-600 mt-1">
            {r.correctCount} dari {r.totalQuestions} soal benar
          </p>
          <div
            className={cn(
              'inline-flex items-center gap-1.5 mt-3 px-4 py-1.5 rounded-full text-sm font-semibold',
              r.passed ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700',
            )}
          >
            {r.passed ? (
              <HiOutlineCheckCircle className="w-4 h-4" />
            ) : (
              <HiOutlineXCircle className="w-4 h-4" />
            )}
            {r.passed ? 'Lulus' : 'Belum lulus'}
          </div>
          <p className="text-xs text-slate-400 mt-2">Nilai kelulusan: {r.passingGrade}%</p>
        </div>
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-[var(--text-secondary)]">Detail jawaban</h3>
        {r.details.map((d, i) => (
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
                {!d.isCorrect && (
                  <p className="text-xs mt-0.5 text-slate-400 italic">
                    Pelajari kembali materi terkait, lalu coba lagi.
                  </p>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const renderFinishConfirm = () => {
    const unansweredCount = totalQ - answeredCount;
    const unansweredIndices = shuffledQuestions
      .map((q, i) => (answers[q.id] === undefined ? i : -1))
      .filter((i) => i >= 0);

    return (
      <div className="flex items-center justify-center min-h-[60vh] px-4">
        <div className="text-center space-y-6 max-w-sm w-full">
          <div className="w-16 h-16 mx-auto rounded-full bg-slate-100 flex items-center justify-center">
            <HiOutlineCheckCircle className="w-8 h-8 text-slate-500" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-[var(--text-primary)]">Selesaikan kuis?</h3>
            <p className="text-sm text-[var(--text-secondary)] mt-2">
              {unansweredCount > 0
                ? `Kamu belum menjawab ${unansweredCount} dari ${totalQ} soal. Semua soal wajib dijawab.`
                : `Kamu sudah menjawab semua ${totalQ} soal. Pastikan jawabanmu yakin.`}
            </p>
          </div>

          {unansweredCount > 0 && (
            <div className="flex flex-wrap justify-center gap-2">
              {unansweredIndices.map((idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setShowFinishConfirm(false);
                    setCurrentIndex(idx);
                  }}
                  className="w-9 h-9 rounded-lg text-xs font-bold bg-amber-100 text-amber-700 border-2 border-amber-300 hover:bg-amber-200 transition-colors cursor-pointer"
                  aria-label={`Loncat ke soal nomor ${idx + 1}`}
                >
                  {idx + 1}
                </button>
              ))}
            </div>
          )}

          <div className="flex flex-wrap gap-3 justify-center">
            <button
              type="button"
              onClick={() => setShowFinishConfirm(false)}
              className="px-5 py-2.5 text-sm font-medium rounded-lg border border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Tinjau ulang
            </button>
            {allAnswered && (
              <button
                type="button"
                onClick={doSubmit}
                disabled={submitting}
                className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 transition-colors cursor-pointer"
              >
                {submitting ? 'Mengirim…' : 'Selesaikan'}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderPlayer = () => (
    <div className="flex flex-col md:flex-row gap-6 max-w-5xl mx-auto px-4 sm:px-6 py-6 h-full">
      {/* Sidebar (desktop) */}
      <aside className="w-full md:w-48 shrink-0 hidden md:block">
        <div className="sticky top-[4.5rem] space-y-4">
          <div>
            <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wide mb-1">
              Module
            </p>
            <p className="text-sm font-medium text-[var(--text-primary)] leading-snug">
              {moduleName}
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold text-[var(--text-muted)] mb-2">Soal</p>
            <div className="grid grid-cols-5 gap-1.5">
              {shuffledQuestions.map((q, i) => {
                const isAnswered = answers[q.id] !== undefined;
                const isCurrent = i === currentIndex;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentIndex(i)}
                    className={cn(
                      'w-8 h-8 rounded-lg text-xs font-bold flex items-center justify-center transition-all cursor-pointer',
                      isCurrent
                        ? 'bg-[var(--primary)] text-white shadow-sm'
                        : isAnswered
                          ? 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                          : 'bg-slate-100 text-slate-500 border border-slate-200 hover:border-slate-300',
                    )}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-2">
              {answeredCount}/{totalQ} dijawab
            </p>
          </div>
        </div>
      </aside>

      <div className="flex-1 min-w-0">
        {isPreview && (
          <div className="mb-4 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-700">
            Mode preview — kuis ini hanya simulasi, jawaban tidak disimpan.
          </div>
        )}

        <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6">
          <p className="text-xs font-semibold text-[var(--text-muted)] mb-2">
            Soal {currentIndex + 1} dari {totalQ}
          </p>
          <p className="text-[15px] font-medium text-[var(--text-primary)] leading-relaxed mb-5">
            {currentQ.question}
          </p>

          <div className="space-y-2.5">
            {currentQ.shuffledOptions.map((opt, displayIdx) => {
              const originalIdx = currentQ.indexMap[displayIdx];
              const isSelected = answers[currentQ.id] === originalIdx;
              return (
                <button
                  key={displayIdx}
                  type="button"
                  onClick={() => selectAnswer(displayIdx)}
                  className={cn(
                    'w-full text-left px-4 py-3 rounded-xl text-sm border-2 transition-all cursor-pointer flex items-start gap-3',
                    isSelected
                      ? 'border-[var(--primary)] bg-[var(--primary-light)] text-[var(--primary)]'
                      : 'border-slate-200 hover:border-slate-300 text-slate-700',
                  )}
                >
                  <span
                    className={cn(
                      'w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0',
                      isSelected ? 'bg-[var(--primary)] text-white' : 'bg-slate-100 text-slate-500',
                    )}
                  >
                    {String.fromCharCode(65 + displayIdx)}
                  </span>
                  <span className="pt-0.5">{opt}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Indicator dots (mobile) */}
        <div className="md:hidden flex justify-center gap-1.5 mt-4 flex-wrap">
          {shuffledQuestions.map((q, i) => (
            <button
              key={q.id}
              type="button"
              onClick={() => setCurrentIndex(i)}
              className={cn(
                'w-2.5 h-2.5 rounded-full transition-all cursor-pointer',
                i === currentIndex
                  ? 'bg-[var(--primary)] scale-125'
                  : answers[q.id] !== undefined
                    ? 'bg-emerald-400'
                    : 'bg-slate-300',
              )}
              aria-label={`Loncat ke soal ${i + 1}`}
            />
          ))}
        </div>

        <div className="flex items-center justify-between mt-6 gap-2">
          {currentIndex > 0 ? (
            <button
              type="button"
              onClick={() => setCurrentIndex((p) => p - 1)}
              className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <HiOutlineChevronLeft className="w-4 h-4" /> Sebelumnya
            </button>
          ) : (
            <div />
          )}

          {currentIndex < totalQ - 1 ? (
            <button
              type="button"
              onClick={() => setCurrentIndex((p) => p + 1)}
              className="flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-[var(--primary)] text-white hover:opacity-90 transition-opacity cursor-pointer"
            >
              Selanjutnya <HiOutlineChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowFinishConfirm(true)}
              disabled={submitting}
              className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <HiOutlineCheckCircle className="w-4 h-4" />
              Selesaikan
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Kuis ${moduleName}`}
      className="fixed inset-0 z-[9999] bg-slate-50 flex flex-col overflow-y-auto"
    >
      <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-4 h-12 flex items-center justify-between shrink-0">
        <span className="text-sm font-semibold text-slate-700 truncate">{courseName}</span>
        <div className="flex items-center gap-3">
          {!result && duration > 0 && (
            <div
              className={cn(
                'flex items-center gap-1.5 text-xs font-mono font-semibold px-2.5 py-1 rounded-md',
                timeLeft <= 60
                  ? 'bg-red-100 text-red-700 animate-pulse'
                  : timeLeft <= 120
                    ? 'bg-amber-100 text-amber-700'
                    : 'bg-slate-100 text-slate-600',
              )}
              aria-live="polite"
            >
              <HiOutlineClock className="w-3.5 h-3.5" />
              {formatTime(timeLeft)}
            </div>
          )}
          {result && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-slate-100 text-[var(--text-muted)] transition-colors cursor-pointer"
              aria-label="Tutup hasil kuis"
            >
              <HiOutlineXMark className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1">
        {result ? renderResult(result) : showFinishConfirm ? renderFinishConfirm() : renderPlayer()}
      </div>
    </div>,
    document.body,
  );
}
