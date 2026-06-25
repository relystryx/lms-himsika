'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { HiOutlineBellAlert, HiOutlineTrash } from 'react-icons/hi2';
import toast from 'react-hot-toast';
import EmptyState from '@/components/ui/EmptyState';
import { PageLoader } from '@/components/ui/Spinner';
import { apiClient } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cn, formatRelativeTime } from '@/lib/utils';
import type { ApiResponse, Notification } from '@/types';

/**
 * /dashboard/notification — halaman tunggal notifikasi untuk semua role.
 * Per-role notification pages dihapus untuk menghindari duplikasi.
 */
export default function NotificationsPage() {
  const { token } = useAuth();
  const router = useRouter();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchNotifications = useCallback(async () => {
    if (!token) return;
    try {
      const res = await apiClient<ApiResponse<Notification[]>>('/notifications', { token });
      setNotifications(res.data ?? []);
    } catch {
      toast.error('Gagal memuat notifikasi.');
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const handleClick = async (notif: Notification) => {
    if (!notif.read && token) {
      try {
        await apiClient(`/notifications/${notif.id}/read`, { method: 'PATCH', token });
        setNotifications((prev) =>
          prev.map((n) => (n.id === notif.id ? { ...n, read: true } : n)),
        );
      } catch {
        /* silent */
      }
    }
    const data = notif.data as Record<string, string> | undefined;
    if (data?.threadId) router.push(`/dashboard/forum?thread=${data.threadId}`);
  };

  const handleDelete = async (id: string) => {
    if (!token) return;
    try {
      await apiClient(`/notifications/${id}`, { method: 'DELETE', token });
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      toast.success('Notifikasi dihapus.');
    } catch {
      toast.error('Gagal menghapus notifikasi.');
    }
  };

  const handleMarkAllRead = async () => {
    if (!token) return;
    try {
      await apiClient('/notifications/read-all', { method: 'PATCH', token });
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      toast.success('Semua notifikasi ditandai sudah dibaca.');
    } catch {
      toast.error('Gagal menandai semua notifikasi.');
    }
  };

  const handleClearAll = async () => {
    if (!token || !confirm('Hapus semua notifikasi?')) return;
    try {
      await apiClient('/notifications', { method: 'DELETE', token });
      setNotifications([]);
      toast.success('Semua notifikasi dihapus.');
    } catch {
      toast.error('Gagal menghapus semua notifikasi.');
    }
  };

  if (isLoading) return <PageLoader />;

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Notifikasi</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            {unreadCount > 0
              ? `${unreadCount} notifikasi belum dibaca.`
              : 'Semua notifikasi sudah kamu baca.'}
          </p>
        </div>

        {notifications.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="px-3 py-1.5 text-[10px] font-bold bg-[var(--primary-light)] text-[var(--primary)] rounded-lg hover:bg-[var(--primary-muted)] transition-all uppercase tracking-wider cursor-pointer"
            >
              Tandai semua dibaca
            </button>
            <button
              type="button"
              onClick={handleClearAll}
              className="px-3 py-1.5 text-[10px] font-bold bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-all uppercase tracking-wider cursor-pointer"
            >
              Hapus semua
            </button>
          </div>
        )}
      </div>

      {notifications.length === 0 ? (
        <EmptyState
          icon={<HiOutlineBellAlert className="w-8 h-8" />}
          title="Belum ada notifikasi"
          description="Notifikasi akan muncul di sini ketika ada aktivitas yang melibatkan kamu."
        />
      ) : (
        <div className="space-y-2 stagger-children">
          {notifications.map((notif) => (
            <div
              key={notif.id}
              role="button"
              tabIndex={0}
              onClick={() => handleClick(notif)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleClick(notif);
                }
              }}
              className={cn(
                'flex items-start gap-4 p-4 rounded-xl border transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]',
                notif.read
                  ? 'bg-white border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)]'
                  : 'bg-[var(--primary-light)]/30 border-[var(--primary-muted)]/50 hover:bg-[var(--primary-light)]/50',
              )}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold text-[var(--text-primary)]">{notif.title}</p>
                  {!notif.read && (
                    <span
                      className="w-2 h-2 rounded-full bg-[var(--primary)] flex-shrink-0"
                      aria-label="Belum dibaca"
                    />
                  )}
                </div>
                <p className="text-sm text-[var(--text-secondary)] mt-0.5 line-clamp-2">
                  {notif.message}
                </p>
                <p className="text-xs text-[var(--text-muted)] mt-1.5">
                  {formatRelativeTime(notif.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleDelete(notif.id);
                }}
                aria-label="Hapus notifikasi"
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-500 hover:bg-red-50 transition-colors cursor-pointer flex-shrink-0"
              >
                <HiOutlineTrash className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
