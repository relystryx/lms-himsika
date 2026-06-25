'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  HiOutlinePaperAirplane,
  HiOutlinePencil,
  HiOutlineTrash,
  HiOutlineXMark,
} from 'react-icons/hi2';
import toast from 'react-hot-toast';
import Avatar from '@/components/ui/Avatar';
import { apiClient } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatRelativeTime } from '@/lib/utils';
import type { ApiResponse, ForumMessage } from '@/types';

interface CourseForumProps {
  courseId: string;
}

/** Forum diskusi publik per course (1 pesan per user, bisa edit/hapus). */
export default function CourseForum({ courseId }: CourseForumProps) {
  const { token, user } = useAuth();
  const [messages, setMessages] = useState<ForumMessage[]>([]);
  const [content, setContent] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [profilePopup, setProfilePopup] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const canModerate = user?.role === 'ADMIN' || user?.role === 'ROOT_ADMIN' || user?.role === 'MENTOR';
  const userHasMessage = messages.some(
    (m) => m.userId === user?.id && !m.isPrivate && !m.threadType,
  );

  const fetchMessages = useCallback(async () => {
    if (!token) return;
    try {
      const res = await apiClient<ApiResponse<ForumMessage[]>>(`/forum/course/${courseId}`, {
        token,
      });
      const publicMessages = (res.data ?? []).filter((m) => !m.isPrivate && !m.threadType);
      setMessages(publicMessages);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  }, [courseId, token]);

  useEffect(() => {
    fetchMessages();
  }, [fetchMessages]);

  const handleSend = async () => {
    const trimmed = content.trim();
    if (!trimmed || !token) return;
    try {
      await apiClient<ApiResponse>(`/forum/course/${courseId}`, {
        method: 'POST',
        token,
        body: JSON.stringify({ content: trimmed }),
      });
      setContent('');
      fetchMessages();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengirim pesan');
    }
  };

  const handleEdit = async (messageId: string) => {
    const trimmed = editContent.trim();
    if (!trimmed || !token) return;
    try {
      await apiClient<ApiResponse>(`/forum/${messageId}`, {
        method: 'PUT',
        token,
        body: JSON.stringify({ content: trimmed }),
      });
      setEditingId(null);
      setEditContent('');
      fetchMessages();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengubah pesan');
    }
  };

  const handleDelete = async (messageId: string) => {
    if (!token || !confirm('Hapus pesan ini?')) return;
    try {
      await apiClient<ApiResponse>(`/forum/${messageId}`, { method: 'DELETE', token });
      fetchMessages();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menghapus pesan');
    }
  };

  /** Cek apakah pesan pernah diedit (selisih waktu > 3 detik dianggap edit). */
  const wasEditedMeta = (msg: ForumMessage) => {
    if (!msg.updatedAt || msg.updatedAt === msg.createdAt) return false;
    return new Date(msg.updatedAt).getTime() - new Date(msg.createdAt).getTime() > 3000;
  };

  return (
    <div className="rounded-xl bg-white border border-[var(--border-subtle)] shadow-[var(--shadow-sm)] overflow-hidden flex flex-col h-full">
      <div className="px-5 py-4 border-b border-[var(--border-subtle)]">
        <h3 className="text-sm font-semibold text-[var(--text-primary)]">Forum diskusi</h3>
        <p className="text-xs text-[var(--text-muted)] mt-0.5">{messages.length} pesan</p>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 max-h-[450px]">
        {isLoading ? (
          <div className="text-center py-8 text-sm text-[var(--text-muted)]">Memuat pesan…</div>
        ) : messages.length === 0 ? (
          <div className="text-center py-8 text-sm text-[var(--text-muted)]">
            Belum ada pesan di forum ini.
          </div>
        ) : (
          messages.map((msg) => {
            const edited = wasEditedMeta(msg);
            return (
              <div key={msg.id} className="flex gap-3">
                <div className="relative flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => setProfilePopup(profilePopup === msg.id ? null : msg.id)}
                    className="cursor-pointer"
                    aria-label={`Lihat profil ${msg.user?.name}`}
                  >
                    <Avatar name={msg.user?.name || ''} src={msg.user?.avatarUrl} size="sm" />
                  </button>

                  {profilePopup === msg.id && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setProfilePopup(null)} />
                      <div className="absolute left-0 top-10 z-50 w-56 rounded-xl bg-white border border-[var(--border-default)] shadow-[var(--shadow-lg)] p-4 space-y-2.5">
                        <div className="flex items-center gap-3">
                          <Avatar name={msg.user?.name || ''} src={msg.user?.avatarUrl} size="md" />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                              {msg.user?.name}
                            </p>
                            <p className="text-xs text-[var(--text-muted)] capitalize">
                              {msg.user?.role?.toLowerCase()}
                            </p>
                          </div>
                        </div>
                        {msg.user?.email && (
                          <p className="text-xs text-[var(--text-secondary)] break-all">
                            {msg.user.email}
                          </p>
                        )}
                      </div>
                    </>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                    <span className="text-sm font-medium text-[var(--text-primary)]">
                      {msg.user?.name}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] text-[var(--text-muted)] capitalize">
                      {msg.user?.role?.toLowerCase()}
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)]">
                      {formatRelativeTime(edited && msg.updatedAt ? msg.updatedAt : msg.createdAt)}
                    </span>
                    {edited && (
                      <span className="text-[10px] text-[var(--text-muted)] italic">diedit</span>
                    )}
                  </div>

                  {editingId === msg.id ? (
                    <div className="flex items-center gap-2 mt-1">
                      <input
                        type="text"
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        className="flex-1 px-3 py-1.5 text-sm rounded-lg border border-[var(--border-default)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleEdit(msg.id);
                        }}
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={() => handleEdit(msg.id)}
                        className="text-[var(--primary)] hover:opacity-80 cursor-pointer"
                        aria-label="Simpan perubahan"
                      >
                        ✓
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="text-[var(--text-muted)] hover:text-red-500 cursor-pointer"
                        aria-label="Batal mengedit"
                      >
                        <HiOutlineXMark className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <p className="text-sm text-[var(--text-secondary)] whitespace-pre-wrap break-words">
                      {msg.content}
                    </p>
                  )}

                  {!editingId && (
                    <div className="flex items-center gap-2 mt-1.5">
                      {msg.userId === user?.id && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(msg.id);
                            setEditContent(msg.content);
                          }}
                          className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--primary)] hover:bg-[var(--primary-light)] transition-colors cursor-pointer"
                          title="Ubah pesan"
                          aria-label="Ubah pesan"
                        >
                          <HiOutlinePencil className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {(msg.userId === user?.id || canModerate) && (
                        <button
                          type="button"
                          onClick={() => handleDelete(msg.id)}
                          className="p-1 rounded text-[var(--text-muted)] hover:text-red-500 hover:bg-red-50 transition-colors cursor-pointer"
                          title="Hapus pesan"
                          aria-label="Hapus pesan"
                        >
                          <HiOutlineTrash className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {user && !userHasMessage && (
        <div className="p-4 border-t border-[var(--border-subtle)]">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSend();
              }}
              placeholder="Tulis pesan…"
              maxLength={500}
              className="flex-1 px-3 py-2 text-sm rounded-xl border border-[var(--border-default)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 focus:border-[var(--primary)] bg-white text-[var(--text-primary)] placeholder-[var(--text-muted)] transition-all"
            />
            <button
              type="button"
              onClick={handleSend}
              disabled={!content.trim()}
              className="p-2.5 rounded-xl bg-[var(--primary)] text-white hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer disabled:cursor-not-allowed"
              aria-label="Kirim pesan"
            >
              <HiOutlinePaperAirplane className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {user && userHasMessage && !editingId && (
        <div className="px-4 py-3 border-t border-[var(--border-subtle)] text-center">
          <p className="text-xs text-[var(--text-muted)]">
            Kamu sudah menulis 1 pesan. Ubah atau hapus pesan sebelumnya untuk mengganti isinya.
          </p>
        </div>
      )}
    </div>
  );
}
