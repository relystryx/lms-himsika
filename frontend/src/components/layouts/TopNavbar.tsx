'use client';

import { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  HiOutlineArrowRightOnRectangle,
  HiOutlineBars3,
  HiOutlineBellAlert,
  HiOutlineChevronDown,
  HiOutlineCog6Tooth,
  HiOutlineHome,
  HiOutlineXMark,
} from 'react-icons/hi2';
import { apiClient } from '@/lib/api';
import { useAuth, getDashboardPath } from '@/lib/auth';
import { connectSocket, disconnectSocket } from '@/lib/socket';
import { cn, formatRelativeTime } from '@/lib/utils';
import Avatar from '@/components/ui/Avatar';
import Dropdown, { DropdownDivider, DropdownItem } from '@/components/ui/Dropdown';
import NotificationBadge from '@/components/ui/NotificationBadge';
import type { ApiResponse, Notification, Role } from '@/types';

/* ─────────── Navigasi per role ─────────── */

interface NavLink {
  label: string;
  href: string;
}

interface NavDropdown {
  label: string;
  items: NavLink[];
}

type NavEntry = NavLink | NavDropdown;

function isDropdownEntry(entry: NavEntry): entry is NavDropdown {
  return 'items' in entry;
}

const studentNav: NavEntry[] = [
  { label: 'Dashboard', href: '/dashboard/student' },
  { label: 'Course Saya', href: '/dashboard/student/my-courses' },
  { label: 'Jelajah Course', href: '/dashboard/student/courses' },
  { label: 'Program', href: '/dashboard/student/programs' },
  { label: 'Forum', href: '/dashboard/forum' },
];

const mentorNav: NavEntry[] = [
  { label: 'Dashboard', href: '/dashboard/mentor' },
  { label: 'Course Saya', href: '/dashboard/mentor/my-courses' },
  { label: 'Jelajah Course', href: '/dashboard/mentor/courses' },
  { label: 'Submission', href: '/dashboard/submissions' },
  { label: 'Forum', href: '/dashboard/forum' },
];

const adminNav: NavEntry[] = [
  {
    label: 'Manajemen',
    items: [
      { label: 'Akun', href: '/dashboard/admin/accounts' },
      { label: 'Mentor', href: '/dashboard/admin/mentors' },
      { label: 'Course', href: '/dashboard/admin/courses' },
    ],
  },
  { label: 'Course Saya', href: '/dashboard/admin/my-courses' },
  { label: 'Submission', href: '/dashboard/submissions' },
  { label: 'Sertifikat', href: '/dashboard/admin/certificates' },
  { label: 'Program', href: '/dashboard/admin/programs' },
  { label: 'Forum', href: '/dashboard/forum' },
];

const navByRole: Record<Role, NavEntry[]> = {
  ROOT_ADMIN: adminNav,
  ADMIN: adminNav,
  MENTOR: mentorNav,
  STUDENT: studentNav,
};

const ROLE_LABEL: Record<Role, string> = {
  ROOT_ADMIN: 'Super Admin',
  ADMIN: 'Admin',
  MENTOR: 'Mentor',
  STUDENT: 'Student',
};

const ROLE_BADGE_CLASS: Record<Role, string> = {
  ROOT_ADMIN: 'bg-red-100 text-red-700',
  ADMIN: 'bg-[var(--secondary-light)] text-[var(--secondary)]',
  MENTOR: 'bg-[var(--primary-light)] text-[var(--primary)]',
  STUDENT: 'bg-emerald-50 text-emerald-700',
};

const REALTIME_NOTIFICATION_EVENTS = [
  'ExitRequestCreated',
  'ContributionRequestCreated',
  'ReviewerRequestCreated',
  'CoursePublishRequested',
  'CourseApproved',
  'CourseRejected',
  'NewCoursePublished',
  'NotificationCreated',
];

/* ─────────── Indikator ─────────── */

/** Badge angka merah di pojok kanan-atas (mis. jumlah item pending). */
function NumberBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] flex items-center justify-center text-[10px] font-bold bg-red-500 text-white rounded-full px-1 ring-2 ring-white">
      {count > 99 ? '99+' : count}
    </span>
  );
}

/** Titik merah tanpa angka (mis. forum punya pesan belum dibaca). */
function RedDot() {
  return (
    <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-red-500 rounded-full ring-2 ring-white" />
  );
}

/* ─────────── Component ─────────── */

export default function TopNavbar() {
  const { user, token, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifs, setNotifs] = useState<Notification[]>([]);
  const [pendingSubmissions, setPendingSubmissions] = useState(0);
  const [pendingMentors, setPendingMentors] = useState(0);
  const [pendingCourses, setPendingCourses] = useState(0);
  const [pendingCertificates, setPendingCertificates] = useState(0);
  const [forumUnread, setForumUnread] = useState(false);

  const fetchNotifs = useCallback(async () => {
    if (!token) return;
    try {
      const res = await apiClient<ApiResponse<Notification[]>>('/notifications?unread=true', {
        token,
      });
      setNotifs(res.data ?? []);
    } catch {
      /* silent */
    }
  }, [token]);

  // Hitung indikator penting per role (submission, mentor, course, sertifikat, forum)
  const fetchBadges = useCallback(async () => {
    if (!token || !user) return;
    const isStaff = user.role === 'MENTOR' || user.role === 'ADMIN' || user.role === 'ROOT_ADMIN';
    const isAdmin = user.role === 'ADMIN' || user.role === 'ROOT_ADMIN';
    const count = (path: string, setter: (n: number) => void) =>
      apiClient<ApiResponse<{ count: number }>>(path, { token })
        .then((res) => setter(res.data?.count ?? 0))
        .catch(() => {});

    // Forum: semua role, hanya butuh tahu ada/tidaknya pesan belum dibaca.
    apiClient<ApiResponse<{ count: number }>>('/messages/unread-count', { token })
      .then((res) => setForumUnread((res.data?.count ?? 0) > 0))
      .catch(() => {});

    if (isStaff) {
      count('/submissions/pending-count', setPendingSubmissions);
    }
    if (isAdmin) {
      count('/users/mentors/pending-count', setPendingMentors);
      count('/courses/pending-count', setPendingCourses);
      count('/certificates/admin/pending-count', setPendingCertificates);
    }
  }, [token, user]);

  useEffect(() => {
    fetchNotifs();
    fetchBadges();
  }, [fetchNotifs, fetchBadges]);

  // Socket.IO untuk notifikasi realtime
  useEffect(() => {
    if (!user || !token) return;
    const socket = connectSocket(user.id);
    const handleNotification = (data: { notification: Notification }) => {
      setNotifs((prev) => [data.notification, ...prev].filter((n) => !n.read));
      // Event notifikasi sering menandai perubahan item pending — segarkan indikator.
      fetchBadges();
    };
    REALTIME_NOTIFICATION_EVENTS.forEach((evt) => socket.on(evt, handleNotification));
    return () => {
      REALTIME_NOTIFICATION_EVENTS.forEach((evt) => socket.off(evt, handleNotification));
      disconnectSocket();
    };
  }, [user, token, fetchBadges]);

  if (!user) return null;

  const navEntries = navByRole[user.role] ?? [];
  const unreadCount = notifs.filter((n) => !n.read).length;
  const isAdminRole = user.role === 'ROOT_ADMIN' || user.role === 'ADMIN';
  const dashboardPath = getDashboardPath(user.role);

  const handleNotifClick = async (notif: Notification) => {
    if (!notif.read && token) {
      try {
        await apiClient(`/notifications/${notif.id}/read`, { method: 'PATCH', token });
        setNotifs((prev) => prev.filter((n) => n.id !== notif.id));
      } catch {
        /* silent */
      }
    }
    const data = notif.data as Record<string, string> | undefined;
    if (data?.threadId) {
      router.push(`/dashboard/forum?thread=${data.threadId}`);
    } else {
      router.push('/dashboard/notification');
    }
  };

  const isActive = (href: string) => {
    if (href === dashboardPath) return pathname === dashboardPath;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  /* ─── Helper komponen kecil ─── */

  // Indikator per menu. `count` → badge angka merah, `dot` → titik merah saja.
  const linkBadge = (label: string): { count?: number; dot?: boolean } | null => {
    switch (label) {
      case 'Submission':
        return pendingSubmissions > 0 ? { count: pendingSubmissions } : null;
      case 'Sertifikat':
        return pendingCertificates > 0 ? { count: pendingCertificates } : null;
      case 'Mentor':
        return pendingMentors > 0 ? { count: pendingMentors } : null;
      case 'Course':
        return pendingCourses > 0 ? { count: pendingCourses } : null;
      case 'Forum':
        return forumUnread ? { dot: true } : null;
      default:
        return null;
    }
  };

  // Indikator versi mobile, rata kanan dalam baris menu.
  const MobileBadge = ({ label }: { label: string }) => {
    const badge = linkBadge(label);
    if (!badge) return null;
    if (badge.dot) {
      return <span className="ml-auto w-2.5 h-2.5 bg-red-500 rounded-full flex-shrink-0" />;
    }
    return (
      <span className="ml-auto min-w-[18px] h-[18px] flex items-center justify-center text-[10px] font-bold bg-red-500 text-white rounded-full px-1 flex-shrink-0">
        {badge.count! > 99 ? '99+' : badge.count}
      </span>
    );
  };

  const DesktopLink = ({ href, label }: NavLink) => {
    const badge = linkBadge(label);
    return (
      <Link
        href={href}
        className={cn(
          'relative px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150 whitespace-nowrap',
          isActive(href)
            ? 'bg-[var(--primary)] text-white shadow-[var(--shadow-sm)]'
            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]',
        )}
      >
        {label}
        {badge?.count ? <NumberBadge count={badge.count} /> : null}
        {badge?.dot ? <RedDot /> : null}
      </Link>
    );
  };

  const DesktopDropdown = ({ label, items }: NavDropdown) => {
    const anyActive = items.some((it) => isActive(it.href));
    const hasBadge = items.some((it) => linkBadge(it.label) != null);
    return (
      <Dropdown
        align="left"
        width="w-48"
        trigger={
          <span
            className={cn(
              'relative flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150 whitespace-nowrap',
              anyActive
                ? 'bg-[var(--primary)] text-white shadow-[var(--shadow-sm)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]',
            )}
          >
            {label}
            <HiOutlineChevronDown className="w-3 h-3 opacity-60 flex-shrink-0" />
            {hasBadge && <RedDot />}
          </span>
        }
      >
        {items.map((it) => {
          const badge = linkBadge(it.label);
          return (
            <Link key={it.href} href={it.href}>
              <DropdownItem active={isActive(it.href)}>
                <span className="flex-1">{it.label}</span>
                {badge?.count ? (
                  <span className="min-w-[18px] h-[18px] flex items-center justify-center text-[10px] font-bold bg-red-500 text-white rounded-full px-1">
                    {badge.count > 99 ? '99+' : badge.count}
                  </span>
                ) : null}
              </DropdownItem>
            </Link>
          );
        })}
      </Dropdown>
    );
  };

  return (
    <>
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[var(--border-subtle)] shadow-[var(--shadow-xs)]">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center h-16 gap-2">
            {/* Logo */}
            <Link href="/" className="flex items-center gap-2.5 mr-4 group flex-shrink-0">
              <Image
                src="/logo.webp"
                alt="Logo HIMSIKA"
                width={34}
                height={34}
                className="rounded-lg object-contain group-hover:scale-105 transition-transform duration-200"
                priority
              />
              <span className="text-base font-bold text-[var(--primary)] hidden sm:block whitespace-nowrap">
                LMS HIMSIKA
              </span>
            </Link>

            {/* Navigasi desktop */}
            <nav
              className="hidden lg:flex items-center gap-1 flex-1 min-w-0"
              aria-label="Navigasi utama"
            >
              {navEntries.map((entry, i) =>
                isDropdownEntry(entry) ? (
                  <DesktopDropdown key={i} {...entry} />
                ) : (
                  <DesktopLink key={entry.href} {...entry} />
                ),
              )}
            </nav>

            <div className="flex items-center gap-1.5 ml-auto">
              {/* Notifikasi */}
              <Dropdown
                align="right"
                width="w-80"
                mobileSheet
                trigger={
                  <span className="relative flex items-center justify-center w-9 h-9 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer">
                    <HiOutlineBellAlert className="w-5 h-5" />
                    <NotificationBadge count={unreadCount} />
                  </span>
                }
              >
                <div className="px-3.5 py-2.5 border-b border-[var(--border-subtle)]">
                  <p className="text-sm font-semibold text-[var(--text-primary)]">Notifikasi</p>
                </div>

                <div className="max-h-64 overflow-y-auto">
                  {notifs.length === 0 ? (
                    <div className="px-4 py-8 text-center">
                      <p className="text-xs text-[var(--text-muted)] font-medium mb-1">
                        Tidak ada notifikasi baru
                      </p>
                      <p className="text-[10px] text-slate-400">
                        Semua notifikasi sudah kamu baca.
                      </p>
                    </div>
                  ) : (
                    notifs.slice(0, 8).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => handleNotifClick(n)}
                        className={cn(
                          'w-full text-left flex items-start gap-3 px-3.5 py-3 transition-colors border-b border-[var(--border-subtle)] last:border-0 cursor-pointer',
                          n.read
                            ? 'hover:bg-[var(--bg-elevated)]'
                            : 'bg-[var(--primary-light)]/30 hover:bg-[var(--primary-light)]/50',
                        )}
                      >
                        <span className="mt-1.5 flex-shrink-0 w-2 h-2">
                          {!n.read && (
                            <span className="block w-2 h-2 rounded-full bg-[var(--primary)]" />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-[var(--text-primary)] mb-0.5">
                            {n.title}
                          </p>
                          <p
                            className={cn(
                              'text-xs line-clamp-2',
                              n.read ? 'text-[var(--text-muted)]' : 'text-[var(--text-secondary)]',
                            )}
                          >
                            {n.message}
                          </p>
                          <p className="text-[10px] text-[var(--text-muted)] mt-0.5">
                            {formatRelativeTime(n.createdAt)}
                          </p>
                        </div>
                      </button>
                    ))
                  )}
                </div>

                <div className="border-t border-[var(--border-subtle)] bg-slate-50/50">
                  <Link href="/dashboard/notification">
                    <DropdownItem>
                      <span className="text-[var(--primary)] text-[10px] w-full text-center font-black uppercase tracking-widest">
                        Lihat semua notifikasi
                      </span>
                    </DropdownItem>
                  </Link>
                </div>
              </Dropdown>

              {/* Profil */}
              <Dropdown
                align="right"
                width="w-60"
                trigger={
                  <span className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer">
                    <Avatar name={user.name} src={user.avatarUrl} size="sm" />
                    <span className="hidden md:flex flex-col items-start min-w-0">
                      <span className="text-sm font-medium text-[var(--text-primary)] truncate max-w-[120px]">
                        {user.name}
                      </span>
                      <span
                        className={cn(
                          'text-[10px] font-semibold px-1.5 rounded-full -mt-0.5',
                          ROLE_BADGE_CLASS[user.role],
                        )}
                      >
                        {ROLE_LABEL[user.role]}
                      </span>
                    </span>
                    <HiOutlineChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] hidden md:block flex-shrink-0" />
                  </span>
                }
              >
                <div className="px-3.5 py-2.5 border-b border-[var(--border-subtle)]">
                  <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                    {user.name}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] truncate">{user.email}</p>
                </div>

                <Link href={dashboardPath}>
                  <DropdownItem
                    active={
                      isAdminRole
                        ? pathname.startsWith('/dashboard/admin')
                        : pathname === dashboardPath
                    }
                  >
                    <HiOutlineHome className="w-4 h-4" />
                    Dashboard
                  </DropdownItem>
                </Link>
                <Link href="/dashboard/settings">
                  <DropdownItem active={pathname === '/dashboard/settings'}>
                    <HiOutlineCog6Tooth className="w-4 h-4" />
                    Pengaturan
                  </DropdownItem>
                </Link>
                <DropdownDivider />
                <DropdownItem danger onClick={logout}>
                  <HiOutlineArrowRightOnRectangle className="w-4 h-4" />
                  Keluar
                </DropdownItem>
              </Dropdown>

              {/* Tombol hamburger mobile */}
              <button
                type="button"
                onClick={() => setMobileOpen((v) => !v)}
                aria-label={mobileOpen ? 'Tutup menu' : 'Buka menu'}
                aria-expanded={mobileOpen}
                className="lg:hidden p-2 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
              >
                {mobileOpen ? (
                  <HiOutlineXMark className="w-5 h-5" />
                ) : (
                  <HiOutlineBars3 className="w-5 h-5" />
                )}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Menu mobile */}
      {mobileOpen && (
        <div className="fixed inset-0 z-20 lg:hidden animate-fade-in">
          <div className="absolute inset-0 bg-black/30" onClick={() => setMobileOpen(false)} />
          <div className="absolute top-16 left-0 right-0 bg-white border-b border-[var(--border-subtle)] shadow-[var(--shadow-lg)] animate-slide-down max-h-[75vh] overflow-y-auto">
            <nav className="p-3 space-y-0.5" aria-label="Navigasi mobile">
              {navEntries.map((entry, i) => {
                if (isDropdownEntry(entry)) {
                  return (
                    <div key={i}>
                      <p className="px-3 py-2 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                        {entry.label}
                      </p>
                      {entry.items.map((it) => (
                        <Link
                          key={it.href}
                          href={it.href}
                          onClick={() => setMobileOpen(false)}
                          className={cn(
                            'flex items-center px-3 py-2.5 pl-6 rounded-lg text-sm font-medium transition-all duration-150',
                            isActive(it.href)
                              ? 'bg-[var(--primary)] text-white shadow-[var(--shadow-sm)]'
                              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]',
                          )}
                        >
                          {it.label}
                          <MobileBadge label={it.label} />
                        </Link>
                      ))}
                    </div>
                  );
                }
                return (
                  <Link
                    key={entry.href}
                    href={entry.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      'flex items-center px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150',
                      isActive(entry.href)
                        ? 'bg-[var(--primary)] text-white shadow-[var(--shadow-sm)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]',
                    )}
                  >
                    {entry.label}
                    <MobileBadge label={entry.label} />
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>
      )}
    </>
  );
}
