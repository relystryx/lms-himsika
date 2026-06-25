'use client';

import { useState } from 'react';
import { HiOutlineChevronDown, HiOutlineChevronUp } from 'react-icons/hi2';
import Avatar from '@/components/ui/Avatar';
import type { Course } from '@/types';

const VISIBLE_LIMIT = 2;

interface SuperAdminEntry {
  id: string;
  name: string | null;
  avatarUrl?: string | null;
  role: string;
}

interface CourseContributorsProps {
  course: Course;
  superAdmins: SuperAdminEntry[];
}

/** Daftar kontributor course: pemilik (mentor/admin) + super admin. */
export default function CourseContributors({ course, superAdmins }: CourseContributorsProps) {
  const [showAll, setShowAll] = useState(false);

  const ownerRole = course.mentor?.role === 'ADMIN' ? 'Admin' : 'Mentor';
  const ownerEntry = {
    id: '__owner__',
    name: course.mentor?.name || ownerRole,
    avatarUrl: course.mentor?.avatarUrl ?? null,
    role: ownerRole,
  };

  const allEntries = [
    ownerEntry,
    ...superAdmins.map((a) => ({
      id: a.id,
      name: a.name || 'Admin',
      avatarUrl: a.avatarUrl,
      role: 'Kontributor',
    })),
  ];

  const totalCount = allEntries.length;
  const visible = showAll ? allEntries : allEntries.slice(0, VISIBLE_LIMIT);
  const hasMore = totalCount > VISIBLE_LIMIT;

  return (
    <div className="rounded-xl bg-white border border-[var(--border-subtle)] shadow-[var(--shadow-sm)] overflow-hidden">
      <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
        <h3 className="text-sm font-semibold text-[var(--text-primary)]">Kontributor</h3>
        <span className="text-xs text-[var(--text-muted)]">{totalCount} kontributor</span>
      </div>

      <div className="p-5 space-y-3">
        {visible.map((entry) => (
          <div key={entry.id} className="flex items-center gap-3">
            <Avatar name={entry.name ?? undefined} src={entry.avatarUrl} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-[var(--text-primary)] truncate">{entry.name}</p>
              <p className="text-xs text-[var(--text-muted)]">{entry.role}</p>
            </div>
          </div>
        ))}

        {hasMore && (
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className="flex items-center gap-1 text-xs text-[var(--primary)] font-medium hover:underline cursor-pointer mt-1"
          >
            {showAll ? (
              <>
                <HiOutlineChevronUp className="w-3 h-3" /> Tampilkan lebih sedikit
              </>
            ) : (
              <>
                <HiOutlineChevronDown className="w-3 h-3" /> Lihat semua (
                {totalCount - VISIBLE_LIMIT} lainnya)
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
