'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  HiOutlineBookOpen,
  HiOutlineChevronLeft,
  HiOutlineChevronRight,
  HiOutlineMagnifyingGlass,
  HiOutlineUserGroup,
} from 'react-icons/hi2';
import Avatar from '@/components/ui/Avatar';
import CourseThumbnail from '@/components/ui/CourseThumbnail';
import EmptyState from '@/components/ui/EmptyState';
import Input from '@/components/ui/Input';
import { PageLoader } from '@/components/ui/Spinner';
import { apiClient } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';
import type { ApiResponse, Course } from '@/types';

const PAGE_SIZE = 6;

interface CourseBrowseViewProps {
  /** Prefix link saat klik card course (mis. `/dashboard/student/course` atau `/dashboard/mentor/course`). */
  detailHrefPrefix: string;
  /** Judul header halaman. */
  title?: string;
  description?: string;
}

/** Daftar course publik (browse) — dipakai bersama student dan mentor untuk eksplorasi katalog. */
export default function CourseBrowseView({
  detailHrefPrefix,
  title = 'Jelajah course',
  description = 'Telusuri seluruh course yang tersedia di LMS HIMSIKA.',
}: CourseBrowseViewProps) {
  const { token } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    if (!token) return;
    apiClient<ApiResponse<Course[]>>('/courses?status=PUBLISHED', { token })
      .then((res) => setCourses(res.data ?? []))
      .catch(() => setCourses([]))
      .finally(() => setIsLoading(false));
  }, [token]);

  // Reset paginasi saat search berubah
  useEffect(() => {
    setCurrentPage(1);
  }, [search]);

  const filtered = useMemo(() => {
    if (!search) return courses;
    const q = search.toLowerCase();
    return courses.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.mentor?.name?.toLowerCase().includes(q) ||
        c.description?.toLowerCase().includes(q),
    );
  }, [courses, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, currentPage]);

  if (isLoading) return <PageLoader />;

  const showingFrom = filtered.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const showingTo = Math.min(currentPage * PAGE_SIZE, filtered.length);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 animate-slide-up">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">{title}</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">{description}</p>
          <p className="text-xs text-[var(--text-muted)] mt-1">{courses.length} course tersedia.</p>
        </div>
        <div className="w-full sm:w-80">
          <Input
            placeholder="Cari course, mentor, atau topik…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            leftIcon={<HiOutlineMagnifyingGlass />}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<HiOutlineBookOpen className="w-8 h-8" />}
          title={search ? 'Tidak ada course yang cocok' : 'Belum ada course tersedia'}
          description={
            search ? 'Coba kata kunci atau topik lain.' : 'Course baru akan segera ditambahkan.'
          }
        />
      ) : (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 stagger-children">
            {paginated.map((course) => (
              <Link
                key={course.id}
                href={`${detailHrefPrefix}/${course.id}`}
                className="h-full flex flex-col rounded-xl bg-white border border-[var(--border-subtle)] shadow-[var(--shadow-sm)] hover:shadow-[var(--shadow-md)] hover:-translate-y-1 transition-all duration-200 overflow-hidden group"
              >
                <CourseThumbnail
                  thumbnailUrl={course.thumbnail}
                  title={course.title}
                  className="h-40 w-full"
                />
                <div className="flex-1 flex flex-col p-4 gap-2">
                  <h3 className="text-sm font-semibold text-[var(--text-primary)] truncate group-hover:text-[var(--primary)] transition-colors leading-snug">
                    {course.title}
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                    {course.description || 'Belum ada deskripsi.'}
                  </p>
                </div>
                <div className="flex items-center justify-between px-4 py-3 border-t border-[var(--border-subtle)] bg-[var(--bg-base)]/50 gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Avatar name={course.mentor?.name} src={course.mentor?.avatarUrl} size="xs" />
                    <span className="truncate text-xs font-medium text-[var(--text-secondary)] max-w-[100px]">
                      {course.mentor?.name || 'Mentor'}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-[var(--text-muted)]">
                    <span className="flex items-center gap-1">
                      <HiOutlineBookOpen className="w-3.5 h-3.5" />
                      {course._count?.modules ?? 0}
                    </span>
                    <span className="flex items-center gap-1">
                      <HiOutlineUserGroup className="w-3.5 h-3.5" />
                      {course._count?.enrollments ?? 0}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2">
            <p className="text-xs text-[var(--text-muted)]">
              Menampilkan{' '}
              <span className="font-semibold text-[var(--text-secondary)]">
                {showingFrom}–{showingTo}
              </span>{' '}
              dari{' '}
              <span className="font-semibold text-[var(--text-secondary)]">{filtered.length}</span>{' '}
              course
            </p>

            {totalPages > 1 && (
              <div className="flex items-center gap-1.5">
                <PageButton
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  ariaLabel="Halaman sebelumnya"
                >
                  <HiOutlineChevronLeft className="w-4 h-4" />
                </PageButton>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                  <PageButton
                    key={page}
                    onClick={() => setCurrentPage(page)}
                    active={page === currentPage}
                    ariaLabel={`Halaman ${page}`}
                  >
                    {page}
                  </PageButton>
                ))}
                <PageButton
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  ariaLabel="Halaman berikutnya"
                >
                  <HiOutlineChevronRight className="w-4 h-4" />
                </PageButton>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

interface PageButtonProps {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
  ariaLabel: string;
}

function PageButton({ children, onClick, disabled, active, ariaLabel }: PageButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex items-center justify-center w-8 h-8 rounded-lg text-xs font-medium transition-all duration-150 cursor-pointer',
        active
          ? 'bg-[var(--primary)] text-white shadow-[var(--shadow-sm)]'
          : 'border border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] disabled:opacity-40 disabled:cursor-not-allowed',
      )}
    >
      {children}
    </button>
  );
}
