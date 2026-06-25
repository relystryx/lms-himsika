'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { HiOutlineChevronRight, HiOutlineClipboardDocumentCheck } from 'react-icons/hi2';
import Avatar from '@/components/ui/Avatar';
import Badge, { type BadgeVariant } from '@/components/ui/Badge';
import EmptyState from '@/components/ui/EmptyState';
import { PageLoader } from '@/components/ui/Spinner';
import { apiClient } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cn, formatDateID } from '@/lib/utils';
import type { ApiResponse, Submission, SubmissionStatus } from '@/types';

const STATUS_TABS: { key: SubmissionStatus | 'ALL'; label: string }[] = [
  { key: 'ALL', label: 'Semua' },
  { key: 'PENDING', label: 'Pending' },
  { key: 'REVIEWED', label: 'Ditinjau' },
  { key: 'ACCEPTED', label: 'Diterima' },
  { key: 'REJECTED', label: 'Ditolak' },
];

const STATUS_META: Record<SubmissionStatus, { variant: BadgeVariant; label: string }> = {
  PENDING: { variant: 'default', label: 'Pending' },
  REVIEWED: { variant: 'info', label: 'Ditinjau' },
  ACCEPTED: { variant: 'success', label: 'Diterima' },
  REJECTED: { variant: 'error', label: 'Ditolak' },
};

/** Inbox submission untuk mentor/admin yang punya hak review. */
export default function SubmissionsInboxPage() {
  const { token } = useAuth();
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeStatus, setActiveStatus] = useState<SubmissionStatus | 'ALL'>('ALL');

  useEffect(() => {
    if (!token) return;
    apiClient<ApiResponse<Submission[]>>('/submissions/inbox', { token })
      .then((res) => setSubmissions(res.data ?? []))
      .catch(() => setSubmissions([]))
      .finally(() => setIsLoading(false));
  }, [token]);

  const filtered = useMemo(
    () =>
      activeStatus === 'ALL'
        ? submissions
        : submissions.filter((s) => s.status === activeStatus),
    [submissions, activeStatus],
  );

  const grouped = useMemo(() => {
    const result: Record<string, Submission[]> = {};
    for (const sub of filtered) {
      const title = sub.lesson?.module?.course?.title ?? 'Course tidak diketahui';
      if (!result[title]) result[title] = [];
      result[title].push(sub);
    }
    return result;
  }, [filtered]);

  if (isLoading) return <PageLoader />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">Submission</h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1">
          Review submission peserta yang masuk ke course yang kamu kelola.
        </p>
      </div>

      <div className="flex gap-1 p-1 bg-slate-100 rounded-xl w-fit overflow-x-auto">
        {STATUS_TABS.map(({ key, label }) => {
          const count =
            key === 'ALL'
              ? submissions.length
              : submissions.filter((s) => s.status === key).length;
          const isActive = activeStatus === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setActiveStatus(key)}
              className={cn(
                'px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap',
                isActive
                  ? 'bg-white text-[var(--text-primary)] shadow-sm'
                  : 'text-slate-500 hover:text-slate-700',
              )}
            >
              {label}
              {count > 0 && (
                <span className="ml-1.5 text-[10px] font-bold bg-slate-200 text-slate-600 px-1.5 py-0.5 rounded-full">
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<HiOutlineClipboardDocumentCheck className="w-8 h-8" />}
          title="Belum ada submission"
          description="Submission akan muncul di sini saat student mengirim tugas."
        />
      ) : (
        <div className="space-y-6">
          {Object.entries(grouped).map(([courseTitle, subs]) => (
            <div key={courseTitle}>
              <h2 className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-3">
                {courseTitle}
              </h2>
              <div className="space-y-2">
                {subs.map((sub) => (
                  <Link
                    key={sub.id}
                    href={`/dashboard/submission/${sub.id}`}
                    className="w-full text-left border border-slate-200 rounded-xl bg-white hover:border-slate-300 hover:bg-slate-50/50 transition-colors cursor-pointer group block"
                  >
                    <div className="px-4 py-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar name={sub.user?.name || '?'} src={sub.user?.avatarUrl} size="sm" />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                            {sub.user?.name}
                          </p>
                          <p className="text-xs text-slate-400 truncate">
                            {sub.lesson?.title} · {formatDateID(sub.createdAt)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {sub.status === 'REVIEWED' && sub.reviewer && (
                          <div className="hidden sm:flex items-center gap-1.5">
                            <Avatar
                              name={sub.reviewer.name}
                              src={sub.reviewer.avatarUrl}
                              size="xs"
                            />
                            <span className="text-[10px] text-blue-500 font-medium">
                              {sub.reviewer.name}
                            </span>
                          </div>
                        )}
                        <Badge variant={STATUS_META[sub.status].variant}>
                          {STATUS_META[sub.status].label}
                        </Badge>
                        <HiOutlineChevronRight className="w-4 h-4 text-slate-400 group-hover:text-slate-600 transition-colors" />
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
