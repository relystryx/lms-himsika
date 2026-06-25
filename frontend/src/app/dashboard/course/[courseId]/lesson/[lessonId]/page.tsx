'use client';

import { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import {
  HiOutlineArrowLeft,
  HiOutlineArrowUpTray,
  HiOutlineCheckCircle,
  HiOutlineDocumentText,
  HiOutlineEye,
  HiOutlinePencilSquare,
  HiOutlinePlusCircle,
  HiOutlineQuestionMarkCircle,
  HiOutlineTrash,
} from 'react-icons/hi2';
import toast from 'react-hot-toast';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import { PageLoader } from '@/components/ui/Spinner';
import QuizPlayer, { type QuizPlayerResult } from '@/components/quiz/QuizPlayer';
import { apiClient } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';
import type { ApiResponse, Lesson, LessonType } from '@/types';

const RichTextEditor = dynamic(() => import('@/components/ui/RichTextEditor'), { ssr: false });

const LESSON_TYPES: { value: LessonType; label: string; icon: React.ReactNode }[] = [
  { value: 'CONTENT', label: 'Materi', icon: <HiOutlineDocumentText className="w-5 h-5" /> },
  { value: 'QUIZ', label: 'Kuis', icon: <HiOutlineQuestionMarkCircle className="w-5 h-5" /> },
  { value: 'SUBMISSION', label: 'Submission', icon: <HiOutlineArrowUpTray className="w-5 h-5" /> },
];

interface QuestionItem {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
}

type SubTab = 'pengantar' | 'kriteria' | 'penilaian' | 'lainnya';

export default function LessonEditorPage() {
  const { courseId, lessonId } = useParams<{ courseId: string; lessonId: string }>();
  const { token } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const viewParam = searchParams.get('view');
  const isSnapshotView = viewParam === 'snapshot';

  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [previewMode, setPreviewMode] = useState(isSnapshotView);
  const [quizPreviewActive, setQuizPreviewActive] = useState(false);
  const [showStartConfirm, setShowStartConfirm] = useState(false);

  // Form dasar
  const [title, setTitle] = useState('');
  const [type, setType] = useState<LessonType>('CONTENT');
  const [content, setContent] = useState('');
  const [moduleId, setModuleId] = useState('');
  const [moduleName, setModuleName] = useState('');

  // Quiz
  const [quizRules, setQuizRules] = useState('');
  const [passingGrade, setPassingGrade] = useState(75);
  const [quizDuration, setQuizDuration] = useState(300);
  const [displayCount, setDisplayCount] = useState(5);
  const [questions, setQuestions] = useState<QuestionItem[]>([]);

  // Question form
  const [showAddQuestion, setShowAddQuestion] = useState(false);
  const [editingQ, setEditingQ] = useState<QuestionItem | null>(null);
  const [qForm, setQForm] = useState<{ question: string; options: string[]; correctIndex: number }>({
    question: '',
    options: ['', '', '', '', ''],
    correctIndex: 0,
  });

  // Submission config
  const [subIntro, setSubIntro] = useState('');
  const [subCriteria, setSubCriteria] = useState('');
  const [subGrading, setSubGrading] = useState('');
  const [subOther, setSubOther] = useState('');
  const [subPreviewTab, setSubPreviewTab] = useState<SubTab>('pengantar');

  const fetchLesson = useCallback(async () => {
    if (!token || !lessonId) return;
    try {
      const url = `/courses/${courseId}/lessons/${lessonId}${viewParam ? `?view=${viewParam}` : ''}`;
      const res = await apiClient<ApiResponse<Lesson>>(url, { token });
      const data = res.data;
      if (data) {
        setLesson(data);
        setTitle(data.title);
        setType(data.type ?? 'CONTENT');
        setContent(data.content ?? '');
        setModuleId(data.moduleId ?? data.module?.id ?? '');
        setModuleName(data.module?.title ?? '');
        if (data.quizData) {
          setQuizRules(data.quizData.rules ?? '');
          setPassingGrade(data.quizData.passingGrade ?? 75);
          setQuizDuration(data.quizData.duration ?? 300);
          setDisplayCount(data.quizData.displayCount ?? 5);
          setQuestions((data.quizData.questions ?? []) as QuestionItem[]);
        }
        if (data.submissionConfig) {
          setSubIntro(data.submissionConfig.introduction ?? '');
          setSubCriteria(data.submissionConfig.criteria ?? '');
          setSubGrading(data.submissionConfig.grading ?? '');
          setSubOther(data.submissionConfig.other ?? '');
        }
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memuat lesson.');
    } finally {
      setIsLoading(false);
    }
  }, [token, courseId, lessonId, viewParam]);

  useEffect(() => {
    fetchLesson();
  }, [fetchLesson]);

  const generateQuizTemplate = () => {
    const mName = moduleName || 'Module';
    const totalQ = Math.min(displayCount, questions.length) || displayCount;
    const dur = Math.round(quizDuration / 60);
    setQuizRules(
      `<p><strong>Ketentuan kuis</strong></p><p>Kuis ini menguji pemahamanmu terhadap materi <strong>${mName}</strong>.</p><ul><li>Jumlah soal: <strong>${totalQ}</strong></li><li>Nilai kelulusan minimal: <strong>${passingGrade}%</strong></li><li>Durasi pengerjaan: <strong>${dur} menit</strong></li></ul><p>Jika nilai belum memenuhi standar kelulusan, kamu dapat mengulang kuis 1 menit setelah selesai. Gunakan jeda tersebut untuk meninjau ulang materi.</p>`,
    );
  };

  const buildSavePayload = () => {
    const payload: Record<string, unknown> = { title, type };
    if (type === 'CONTENT') {
      payload.content = content;
    } else if (type === 'QUIZ') {
      payload.quizData = {
        rules: quizRules,
        passingGrade,
        duration: quizDuration,
        displayCount,
        questions,
      };
      payload.content = content;
    } else if (type === 'SUBMISSION') {
      payload.submissionConfig = {
        introduction: subIntro,
        criteria: subCriteria,
        grading: subGrading,
        other: subOther,
      };
      payload.content = content;
    }
    return payload;
  };

  const handleSave = async () => {
    if (!title.trim() || !token) {
      toast.error('Judul lesson wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      const mid = moduleId || '0';
      await apiClient<ApiResponse>(`/courses/${courseId}/modules/${mid}/lessons/${lessonId}`, {
        method: 'PUT',
        token,
        body: JSON.stringify(buildSavePayload()),
      });
      toast.success('Lesson tersimpan.');
      router.push(`/dashboard/course/${courseId}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menyimpan lesson.');
    } finally {
      setSaving(false);
    }
  };

  const handleBack = async () => {
    const hasContent =
      content.trim() || questions.length > 0 || subIntro.trim() || subGrading.trim();
    if (!hasContent && (lesson?.title === 'Lesson baru' || lesson?.title === 'Lesson Baru')) {
      if (confirm('Lesson ini masih kosong. Hapus lesson?')) {
        try {
          const mid = moduleId || '0';
          await apiClient<ApiResponse>(
            `/courses/${courseId}/modules/${mid}/lessons/${lessonId}`,
            { method: 'DELETE', token: token! },
          );
          toast.success('Lesson dihapus.');
        } catch {
          /* silent */
        }
      }
    }
    router.push(`/dashboard/course/${courseId}${viewParam ? `?view=${viewParam}` : ''}`);
  };

  /* Question CRUD */
  const openAddQuestion = () => {
    setEditingQ(null);
    setQForm({ question: '', options: ['', '', '', '', ''], correctIndex: 0 });
    setShowAddQuestion(true);
  };
  const openEditQuestion = (q: QuestionItem) => {
    setEditingQ(q);
    const opts = [...q.options];
    while (opts.length < 5) opts.push('');
    setQForm({ question: q.question, options: opts, correctIndex: q.correctIndex });
    setShowAddQuestion(true);
  };
  const saveQuestion = () => {
    if (!qForm.question.trim()) {
      toast.error('Pertanyaan wajib diisi.');
      return;
    }
    const validOpts = qForm.options.filter((o) => o.trim());
    if (validOpts.length < 2) {
      toast.error('Minimal 2 opsi jawaban.');
      return;
    }
    if (qForm.correctIndex >= validOpts.length) {
      toast.error('Tandai opsi jawaban yang benar.');
      return;
    }
    const newQ: QuestionItem = {
      id: editingQ?.id ?? `q${Date.now()}`,
      question: qForm.question,
      options: validOpts,
      correctIndex: qForm.correctIndex,
    };
    if (editingQ) {
      setQuestions((prev) => prev.map((q) => (q.id === editingQ.id ? newQ : q)));
    } else {
      setQuestions((prev) => [...prev, newQ]);
    }
    setShowAddQuestion(false);
  };
  const deleteQuestion = (id: string) => {
    if (confirm('Hapus soal ini?')) {
      setQuestions((prev) => prev.filter((q) => q.id !== id));
    }
  };

  if (isLoading) return <PageLoader />;
  if (!lesson) {
    return <div className="text-center py-20 text-[var(--text-muted)]">Lesson tidak ditemukan.</div>;
  }

  /* ─────────── Preview mode ─────────── */
  if (previewMode) {
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between p-4 rounded-xl bg-amber-50 border border-amber-200 flex-wrap gap-2">
          <div className="flex items-center gap-2 text-amber-700">
            <HiOutlineEye className="w-5 h-5" aria-hidden />
            <span className="text-sm font-medium">
              {isSnapshotView ? 'Snapshot preview — versi diajukan' : 'Mode preview'}
            </span>
          </div>
          {isSnapshotView ? (
            <Link
              href={`/dashboard/course/${courseId}${viewParam ? `?view=${viewParam}` : ''}`}
              className="flex items-center gap-1.5 text-sm font-medium text-amber-700 hover:text-amber-900 transition-colors"
            >
              <HiOutlineArrowLeft className="w-4 h-4" />
              Kembali ke course
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => setPreviewMode(false)}
              className="flex items-center gap-2 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--primary)] transition-colors cursor-pointer"
            >
              <HiOutlinePencilSquare className="w-4 h-4" /> Kembali ke editor
            </button>
          )}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-6 sm:p-8">
          <h1 className="text-xl font-bold text-slate-900 mb-4">{title}</h1>
          <div className="h-px bg-slate-100 mb-6" />

          {type === 'CONTENT' && (
            <div
              className="lesson-content"
              dangerouslySetInnerHTML={{
                __html: content || '<p class="text-slate-400">Belum ada konten.</p>',
              }}
            />
          )}

          {type === 'QUIZ' && (
            <div className="space-y-4">
              {quizPreviewActive ? (
                <QuizPreviewPlayer
                  questions={questions}
                  displayCount={displayCount}
                  passingGrade={passingGrade}
                  duration={quizDuration}
                  moduleName={moduleName}
                  onClose={() => setQuizPreviewActive(false)}
                />
              ) : (
                <>
                  {quizRules && (
                    <div
                      className="lesson-content"
                      dangerouslySetInnerHTML={{ __html: quizRules }}
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (questions.length === 0) {
                        toast.error('Belum ada soal di kuis ini.');
                        return;
                      }
                      setShowStartConfirm(true);
                    }}
                    className="px-6 py-2.5 text-sm font-semibold bg-[var(--primary)] text-white rounded-lg hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    Mulai simulasi kuis
                  </button>

                  <Modal
                    isOpen={showStartConfirm}
                    onClose={() => setShowStartConfirm(false)}
                    title="Mulai simulasi kuis?"
                    size="sm"
                  >
                    <div className="space-y-4">
                      <p className="text-sm text-[var(--text-secondary)]">
                        Simulasi tidak menyimpan nilai. Hanya untuk mencoba alur kuis dari sisi
                        student.
                      </p>
                      <div className="flex justify-end gap-3">
                        <Button variant="ghost" onClick={() => setShowStartConfirm(false)}>
                          Batal
                        </Button>
                        <Button
                          onClick={() => {
                            setShowStartConfirm(false);
                            setQuizPreviewActive(true);
                          }}
                        >
                          Lanjut
                        </Button>
                      </div>
                    </div>
                  </Modal>
                </>
              )}
            </div>
          )}

          {type === 'SUBMISSION' && (
            <div className="space-y-6">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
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
                      onClick={() => setSubPreviewTab(key)}
                      className={cn(
                        'flex-1 px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap',
                        subPreviewTab === key
                          ? 'text-[var(--primary)] border-b-2 border-[var(--primary)] bg-white'
                          : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50',
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="p-5 min-h-[120px]">
                  <SubPreviewBody
                    tab={subPreviewTab}
                    contents={{
                      pengantar: subIntro,
                      kriteria: subCriteria,
                      penilaian: subGrading,
                      lainnya: subOther,
                    }}
                  />
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl p-6 space-y-4">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  Upload submission
                </h3>
                <div className="flex flex-col items-center justify-center p-8 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 opacity-60 cursor-not-allowed">
                  <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center mb-3">
                    <HiOutlineArrowUpTray className="w-5 h-5 text-slate-500" aria-hidden />
                  </div>
                  <p className="text-sm font-medium text-[var(--text-primary)]">Upload file</p>
                  <p className="text-xs text-slate-400 mt-1">
                    Disabled di mode preview — student lihat tampilan ini saat mengumpulkan tugas.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  /* ─────────── Editor mode ─────────── */
  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between animate-slide-up flex-wrap gap-2">
        <button
          type="button"
          onClick={handleBack}
          className="flex items-center gap-2 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
        >
          <HiOutlineArrowLeft className="w-4 h-4" /> Kembali
        </button>
        <div className="flex items-center gap-2">
          {!isSnapshotView && (
            <Button variant="outline" size="sm" onClick={() => setPreviewMode(true)}>
              <HiOutlineEye className="w-4 h-4" /> Preview
            </Button>
          )}
          <Button size="sm" onClick={isSnapshotView ? handleBack : handleSave} isLoading={saving}>
            <HiOutlineCheckCircle className="w-4 h-4" />
            {isSnapshotView ? 'Tutup' : 'Simpan & selesai'}
          </Button>
        </div>
      </div>

      <div className="surface-card p-6">
        <Input
          label="Judul lesson"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Tulis judul lesson…"
        />
      </div>

      <div className="surface-card p-6">
        <label className="block text-sm font-semibold text-[var(--text-primary)] mb-3">
          Format lesson
        </label>
        <div className="flex flex-wrap gap-3">
          {LESSON_TYPES.map((lt) => (
            <button
              key={lt.value}
              type="button"
              onClick={() => setType(lt.value)}
              className={cn(
                'flex items-center gap-2 px-4 py-2.5 rounded-xl border-2 transition-all cursor-pointer',
                type === lt.value
                  ? 'border-[var(--primary)] bg-[var(--primary-light)] text-[var(--primary)]'
                  : 'border-[var(--border-subtle)] hover:border-[var(--border-hover)] text-[var(--text-secondary)]',
              )}
              aria-pressed={type === lt.value}
            >
              {lt.icon}
              <span className="text-sm font-semibold">{lt.label}</span>
            </button>
          ))}
        </div>
      </div>

      {type === 'CONTENT' && (
        <div className="surface-card p-6 space-y-3">
          <label className="block text-sm font-semibold text-[var(--text-primary)]">
            Isi materi
          </label>
          <RichTextEditor content={content} onChange={setContent} placeholder="Tulis materi di sini…" />
        </div>
      )}

      {type === 'QUIZ' && (
        <div className="space-y-4">
          <div className="surface-card p-6 space-y-3">
            <div className="flex items-center justify-between">
              <label className="block text-sm font-semibold text-[var(--text-primary)]">
                Aturan kuis
              </label>
              <button
                type="button"
                onClick={generateQuizTemplate}
                className="text-xs font-medium text-[var(--primary)] hover:underline cursor-pointer"
              >
                Pakai template default
              </button>
            </div>
            <RichTextEditor
              content={quizRules}
              onChange={setQuizRules}
              placeholder="Tulis aturan kuis atau klik 'Pakai template default'…"
            />
          </div>

          <div className="surface-card p-6">
            <label className="block text-sm font-semibold text-[var(--text-primary)] mb-3">
              Pengaturan kuis
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Input
                label="Nilai kelulusan (%)"
                type="number"
                value={String(passingGrade)}
                onChange={(e) => setPassingGrade(Number(e.target.value))}
              />
              <Input
                label="Durasi (menit)"
                type="number"
                value={String(Math.round(quizDuration / 60))}
                onChange={(e) => setQuizDuration(Number(e.target.value) * 60)}
              />
              <Input
                label="Soal ditampilkan"
                type="number"
                value={String(displayCount)}
                onChange={(e) => setDisplayCount(Number(e.target.value))}
              />
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-2">
              Dari total {questions.length} soal, sistem akan menampilkan{' '}
              {Math.min(displayCount, questions.length)} soal secara acak.
            </p>
          </div>

          <div className="surface-card p-6">
            <div className="flex items-center justify-between mb-4">
              <label className="text-sm font-semibold text-[var(--text-primary)]">
                Bank soal ({questions.length} soal)
              </label>
              <Button size="sm" onClick={openAddQuestion}>
                <HiOutlinePlusCircle className="w-4 h-4" /> Tambah soal
              </Button>
            </div>
            {questions.length === 0 ? (
              <p className="text-center text-sm text-[var(--text-muted)] py-8">
                Belum ada soal. Tambahkan soal pertama untuk memulai.
              </p>
            ) : (
              <div className="space-y-2">
                {questions.map((q, i) => (
                  <div
                    key={q.id}
                    className="flex items-start gap-3 p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] group"
                  >
                    <span className="text-xs font-bold text-[var(--text-muted)] mt-0.5 w-6 shrink-0">
                      {i + 1}.
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[var(--text-primary)] mb-1">
                        {q.question}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {q.options.map((opt, oi) => (
                          <span
                            key={oi}
                            className={cn(
                              'text-xs px-2 py-0.5 rounded',
                              oi === q.correctIndex
                                ? 'bg-emerald-100 text-emerald-700 font-semibold'
                                : 'bg-slate-100 text-slate-600',
                            )}
                          >
                            {String.fromCharCode(65 + oi)}. {opt}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => openEditQuestion(q)}
                        aria-label="Edit soal"
                        className="p-1 text-[var(--text-muted)] hover:text-[var(--primary)] cursor-pointer"
                      >
                        <HiOutlinePencilSquare className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteQuestion(q.id)}
                        aria-label="Hapus soal"
                        className="p-1 text-[var(--text-muted)] hover:text-red-500 cursor-pointer"
                      >
                        <HiOutlineTrash className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {type === 'SUBMISSION' && (
        <div className="space-y-4">
          <SubmissionConfigField
            label="Pengantar"
            value={subIntro}
            onChange={setSubIntro}
            placeholder="Tulis pengantar tugas untuk student…"
          />
          <SubmissionConfigField
            label="Kriteria"
            value={subCriteria}
            onChange={setSubCriteria}
            placeholder="Jelaskan kriteria submission yang harus dipenuhi…"
          />
          <SubmissionConfigField
            label="Penilaian"
            value={subGrading}
            onChange={setSubGrading}
            placeholder="Jelaskan cara penilaian submission ini…"
          />
          <SubmissionConfigField
            label="Lainnya"
            value={subOther}
            onChange={setSubOther}
            placeholder="Catatan tambahan, referensi, dsb."
          />
        </div>
      )}

      <Modal
        isOpen={showAddQuestion}
        onClose={() => setShowAddQuestion(false)}
        title={editingQ ? 'Edit soal' : 'Tambah soal'}
        size="lg"
      >
        <div className="space-y-4">
          <div>
            <label
              htmlFor="quiz-question"
              className="block text-sm font-semibold text-[var(--text-primary)] mb-1.5"
            >
              Pertanyaan
            </label>
            <textarea
              id="quiz-question"
              value={qForm.question}
              onChange={(e) => setQForm((p) => ({ ...p, question: e.target.value }))}
              rows={3}
              className="w-full px-4 py-2.5 rounded-lg text-sm bg-white text-[var(--text-primary)] border border-[var(--border-default)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 focus:border-[var(--primary)] resize-none"
              placeholder="Tulis pertanyaan…"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-[var(--text-primary)] mb-1.5">
              Opsi jawaban (A–E)
            </label>
            <div className="space-y-2">
              {qForm.options.map((opt, i) => (
                <div key={i} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setQForm((p) => ({ ...p, correctIndex: i }))}
                    aria-label={`Tandai opsi ${String.fromCharCode(65 + i)} sebagai jawaban benar`}
                    className={cn(
                      'w-8 h-8 rounded-full text-xs font-bold flex items-center justify-center border-2 shrink-0 cursor-pointer transition-all',
                      qForm.correctIndex === i
                        ? 'border-emerald-500 bg-emerald-500 text-white'
                        : 'border-[var(--border-default)] text-[var(--text-muted)] hover:border-emerald-300',
                    )}
                  >
                    {String.fromCharCode(65 + i)}
                  </button>
                  <input
                    value={opt}
                    onChange={(e) => {
                      const o = [...qForm.options];
                      o[i] = e.target.value;
                      setQForm((p) => ({ ...p, options: o }));
                    }}
                    className="flex-1 px-3 py-2 rounded-lg text-sm bg-white text-[var(--text-primary)] border border-[var(--border-default)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20"
                    placeholder={`Opsi ${String.fromCharCode(65 + i)}${i >= 2 ? ' (opsional)' : ''}`}
                  />
                </div>
              ))}
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-2">
              Klik huruf untuk menandai jawaban benar. Opsi kosong otomatis diabaikan.
            </p>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="ghost" onClick={() => setShowAddQuestion(false)}>
              Batal
            </Button>
            <Button onClick={saveQuestion}>{editingQ ? 'Simpan' : 'Tambah'}</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function SubmissionConfigField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  return (
    <div className="surface-card p-6 space-y-3">
      <label className="block text-sm font-semibold text-[var(--text-primary)]">{label}</label>
      <RichTextEditor content={value} onChange={onChange} placeholder={placeholder} />
    </div>
  );
}

/**
 * Simulasi kuis untuk preview mentor — pilih dan acak soal sekali via useMemo
 * supaya tidak terjadi `Math.random()` di dalam render.
 */
function QuizPreviewPlayer({
  questions,
  displayCount,
  passingGrade,
  duration,
  moduleName,
  onClose,
}: {
  questions: QuestionItem[];
  displayCount: number;
  passingGrade: number;
  duration: number;
  moduleName: string;
  onClose: () => void;
}) {
  // Shuffle pilihan soal dilakukan di useEffect supaya tidak melanggar
  // aturan purity React (Math.random tidak boleh dijalankan saat render).
  const [selectedSet, setSelectedSet] = useState<QuestionItem[]>([]);
  useEffect(() => {
    const copy = questions.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    setSelectedSet(copy.slice(0, Math.min(displayCount, copy.length)));
  }, [questions, displayCount]);
  if (selectedSet.length === 0) return null;

  return (
    <QuizPlayer
      config={{
        courseName: 'Mode preview',
        moduleName: moduleName || 'Module',
        duration,
        passingGrade,
        questions: selectedSet.map((q) => ({
          id: q.id,
          question: q.question,
          options: q.options,
          correctIndex: q.correctIndex,
        })),
      }}
      onSubmit={async (answers) => {
        let correct = 0;
        const details = selectedSet.map((q) => {
          const selected = answers[q.id] ?? -1;
          const isCorrect = selected === q.correctIndex;
          if (isCorrect) correct++;
          return {
            questionId: q.id,
            question: q.question,
            options: q.options,
            selectedIndex: selected,
            isCorrect,
          };
        });
        const total = details.length;
        const score = total > 0 ? Math.round((correct / total) * 100) : 0;
        return {
          score,
          totalQuestions: total,
          correctCount: correct,
          passed: score >= passingGrade,
          passingGrade,
          details,
        } as QuizPlayerResult;
      }}
      onClose={onClose}
      isPreview
    />
  );
}

function SubPreviewBody({
  tab,
  contents,
}: {
  tab: SubTab;
  contents: { pengantar: string; kriteria: string; penilaian: string; lainnya: string };
}) {
  const content = contents[tab];
  if (!content) {
    return <p className="text-sm text-slate-400 italic">Belum ada konten.</p>;
  }
  return <div className="lesson-content text-sm" dangerouslySetInnerHTML={{ __html: content }} />;
}
