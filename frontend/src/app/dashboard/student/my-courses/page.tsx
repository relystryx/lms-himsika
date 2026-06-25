'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  HiOutlineAcademicCap,
  HiOutlineArrowRight,
  HiOutlineBookOpen,
  HiOutlineCheckCircle,
} from 'react-icons/hi2';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import EmptyState from '@/components/ui/EmptyState';
import { PageLoader } from '@/components/ui/Spinner';
import Tabs from '@/components/ui/Tabs';
import { apiClient } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { ApiResponse, Enrollment } from '@/types';

type TabKey = 'in-progress' | 'completed';

export default function StudentMyCoursesPage() {
  const { token } = useAuth();
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabKey>('in-progress');

  const fetchEnrollments = useCallback(async () => {
    if (!token) return;
    try {
      const res = await apiClient<ApiResponse<Enrollment[]>>('/enrollments/my', { token });
      setEnrollments(res.data ?? []);
    } catch {
      setEnrollments([]);
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchEnrollments();
  }, [fetchEnrollments]);

  const inProgress = useMemo(
    () => enrollments.filter((e) => (e.progress?.percentage ?? 0) < 100),
    [enrollments],
  );
  const completed = useMemo(
    () => enrollments.filter((e) => (e.progress?.percentage ?? 0) === 100),
    [enrollments],
  );

  const currentList = activeTab === 'in-progress' ? inProgress : completed;

  if (isLoading) return <PageLoader />;

  return (
    <div className="space-y-8 animate-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">Course saya</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1.5">
            Kelola dan lanjutkan progress belajar di {enrollments.length} course kamu.
          </p>
        </div>
        <Link href="/dashboard/student/courses">
          <Button variant="secondary">Jelajah course</Button>
        </Link>
      </div>

      <Tabs
        tabs={[
          {
            id: 'in-progress',
            label: 'Sedang dipelajari',
            icon: <HiOutlineBookOpen className="w-4 h-4" />,
            count: inProgress.length,
          },
          {
            id: 'completed',
            label: 'Selesai',
            icon: <HiOutlineCheckCircle className="w-4 h-4" />,
            count: completed.length,
          },
        ]}
        activeTab={activeTab}
        onTabChange={(id) => setActiveTab(id as TabKey)}
      />

      {currentList.length === 0 ? (
        <EmptyState
          icon={
            activeTab === 'in-progress' ? (
              <HiOutlineBookOpen className="w-8 h-8" />
            ) : (
              <HiOutlineAcademicCap className="w-8 h-8" />
            )
          }
          title={
            activeTab === 'in-progress'
              ? 'Belum ada course yang dipelajari'
              : 'Belum ada course yang selesai'
          }
          description={
            activeTab === 'in-progress'
              ? 'Mulai belajar dengan memilih course dari katalog LMS HIMSIKA.'
              : 'Selesaikan seluruh materi untuk melihat course di sini.'
          }
          action={
            activeTab === 'in-progress' ? (
              <Link href="/dashboard/student/courses">
                <Button>Jelajah course</Button>
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 stagger-children">
          {currentList.map((enrollment) => (
            <EnrollmentRow key={enrollment.id} enrollment={enrollment} />
          ))}
        </div>
      )}
    </div>
  );
}

function EnrollmentRow({ enrollment }: { enrollment: Enrollment }) {
  const progress = enrollment.progress?.percentage ?? 0;
  const completedLessons = enrollment.progress?.completed ?? 0;
  const totalLessons = enrollment.progress?.total ?? 0;

  return (
    <div className="group p-6 rounded-2xl bg-white border border-[var(--border-subtle)] shadow-sm hover:shadow-md hover:border-[var(--primary-muted)] transition-all duration-300">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-3 mb-2 flex-wrap">
            <h3 className="text-lg font-bold text-[var(--text-primary)] group-hover:text-[var(--primary)] transition-colors">
              {enrollment.course.title}
            </h3>
            {progress === 100 && <Badge variant="success">Selesai</Badge>}
          </div>
          <p className="text-sm text-[var(--text-muted)] mb-5">
            oleh {enrollment.course.mentor?.name}
          </p>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[var(--primary)] uppercase tracking-wider">
                Progress belajar
              </span>
              <span className="text-xs font-bold text-[var(--text-primary)]">{progress}%</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-50 border border-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-[var(--primary)] shadow-[var(--shadow-brand)] transition-all duration-700 ease-out"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="text-[10px] font-medium text-[var(--text-muted)]">
              {completedLessons} dari {totalLessons} materi selesai
            </p>
          </div>
        </div>

        <div className="flex-shrink-0">
          <Link href={`/course/${enrollment.course.id}`}>
            <Button variant={progress < 100 ? 'primary' : 'outline'} className="px-6">
              {progress === 0 ? 'Mulai belajar' : progress < 100 ? 'Lanjutkan' : 'Tinjau ulang'}
              <HiOutlineArrowRight className="w-4 h-4 ml-1.5" />
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
