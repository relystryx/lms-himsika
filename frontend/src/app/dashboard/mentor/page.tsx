'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  HiOutlineArrowRight,
  HiOutlineBookOpen,
  HiOutlinePlusCircle,
  HiOutlineUsers,
} from 'react-icons/hi2';
import Badge, { type BadgeVariant } from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import { PageLoader } from '@/components/ui/Spinner';
import { StatsCard } from '@/components/dashboard';
import { apiClient } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { ApiResponse, Course, CourseStatus } from '@/types';

const STATUS_META: Record<CourseStatus, { variant: BadgeVariant; label: string }> = {
  DRAFT: { variant: 'warning', label: 'Draft' },
  PENDING: { variant: 'info', label: 'Menunggu review' },
  UPDATE: { variant: 'info', label: 'Menunggu approval update' },
  PUBLISHED: { variant: 'success', label: 'Terpublikasi' },
  ARCHIVED: { variant: 'default', label: 'Arsip' },
};

export default function MentorDashboardPage() {
  const { user, token } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    apiClient<ApiResponse<Course[]>>('/courses', { token })
      .then((res) => setCourses(res.data ?? []))
      .catch(() => setCourses([]))
      .finally(() => setIsLoading(false));
  }, [token]);

  if (isLoading) return <PageLoader />;

  const myCourses = courses.filter((c) => c.mentorId === user?.id);
  const publishedCourses = myCourses.filter((c) => c.status === 'PUBLISHED');
  const totalParticipants = publishedCourses.reduce(
    (sum, c) => sum + (c._count?.enrollments ?? 0),
    0,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Halo, {user?.name}</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">Dashboard mentor</p>
        </div>
        <Link href="/dashboard/mentor/my-courses">
          <Button>
            <HiOutlinePlusCircle className="w-4 h-4" />
            Buat course
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 stagger-children">
        <StatsCard
          icon={<HiOutlineBookOpen className="w-6 h-6" />}
          value={publishedCourses.length}
          label="Course terpublikasi"
          variant="primary"
        />
        <StatsCard
          icon={<HiOutlineUsers className="w-6 h-6" />}
          value={totalParticipants}
          label="Total peserta"
          variant="success"
        />
      </div>

      <Card padding="lg">
        <div className="flex items-center justify-between mb-6 gap-3">
          <h2 className="text-lg font-bold text-[var(--text-primary)]">Course saya</h2>
          <Link href="/dashboard/mentor/my-courses">
            <Button variant="ghost" size="sm">
              Kelola semua
              <HiOutlineArrowRight className="w-4 h-4" />
            </Button>
          </Link>
        </div>
        <div className="space-y-3">
          {myCourses.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)] text-center py-10">
              Belum ada course. Buat course pertamamu untuk mulai mengajar.
            </p>
          ) : (
            myCourses.slice(0, 5).map((course) => (
              <Link
                key={course.id}
                href={`/dashboard/course/${course.id}`}
                className="flex items-center justify-between p-4 rounded-2xl border border-[var(--border-subtle)] bg-white hover:border-[var(--primary)] hover:shadow-md transition-all duration-300 group gap-3"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400 group-hover:bg-[var(--primary-light)] group-hover:text-[var(--primary)] transition-colors">
                    <HiOutlineBookOpen className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[var(--text-primary)] group-hover:text-[var(--primary)] transition-colors truncate">
                      {course.title}
                    </p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[10px] font-medium text-[var(--text-muted)]">
                        {course._count?.modules ?? 0} module
                      </span>
                      <span className="w-1 h-1 rounded-full bg-slate-200" />
                      <span className="text-[10px] font-medium text-[var(--text-muted)]">
                        {course._count?.enrollments ?? 0} peserta
                      </span>
                    </div>
                  </div>
                </div>
                <Badge variant={STATUS_META[course.status].variant}>
                  {STATUS_META[course.status].label}
                </Badge>
              </Link>
            ))
          )}
          {myCourses.length > 5 && (
            <p className="text-[10px] text-center text-[var(--text-muted)] font-medium pt-2">
              Menampilkan 5 course terakhir.
            </p>
          )}
        </div>
      </Card>
    </div>
  );
}
