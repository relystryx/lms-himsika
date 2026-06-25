'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import {
  HiEllipsisVertical,
  HiOutlineBars3,
  HiOutlineChatBubbleLeftRight,
  HiOutlineCheckCircle,
  HiOutlineMagnifyingGlass,
  HiOutlinePaperAirplane,
  HiOutlinePencil,
  HiOutlinePhoto,
  HiOutlinePlusCircle,
  HiOutlineTrash,
  HiOutlineUsers,
  HiOutlineXMark,
} from 'react-icons/hi2';
import toast from 'react-hot-toast';
import Avatar from '@/components/ui/Avatar';
import Button from '@/components/ui/Button';
import Dropdown, { DropdownItem } from '@/components/ui/Dropdown';
import Modal from '@/components/ui/Modal';
import { PageLoader } from '@/components/ui/Spinner';
import { useAuth } from '@/lib/auth';
import { cn, formatRelativeTime, getImageUrl } from '@/lib/utils';
import { messageApi } from '@/services/message.service';
import {
  connectSocket,
  getSocket,
  joinDMRoom,
  joinGroupRoom,
  leaveDMRoom,
  leaveGroupRoom,
} from '@/lib/socket';
import type { Conversation, Message, Role, UserProfile } from '@/types';

/* ─────────── Helpers ─────────── */

const ROLE_LABEL: Record<string, string> = {
  ROOT_ADMIN: 'Super Admin',
  ADMIN: 'Admin',
  MENTOR: 'Mentor',
  STUDENT: 'Student',
};

function formatRole(role?: string): string {
  if (!role) return '';
  return ROLE_LABEL[role] ?? role;
}

function roleBadgeColor(role?: string): string {
  if (role === 'ROOT_ADMIN' || role === 'ADMIN') return 'bg-red-500';
  if (role === 'MENTOR') return 'bg-[var(--primary)]';
  return 'bg-slate-400';
}

function getConversationId(conv: Conversation): string {
  return conv.type === 'dm' ? `dm_${conv.partner?.id}` : `group_${conv.group?.id}`;
}

interface ApprovalMetadata {
  requestType?: string;
  status?: 'PENDING' | 'APPROVED' | 'REJECTED';
}

/* ─────────── Page wrapper (Suspense for useSearchParams) ─────────── */

export default function ForumPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <ForumPageInner />
    </Suspense>
  );
}

function ForumPageInner() {
  const { user, token } = useAuth();
  const searchParams = useSearchParams();

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [convSearch, setConvSearch] = useState('');
  const [isNewConvOpen, setIsNewConvOpen] = useState(false);
  const [isGroupMembersOpen, setIsGroupMembersOpen] = useState(false);
  const [profileModal, setProfileModal] = useState<{ open: boolean; userId: string }>({
    open: false,
    userId: '',
  });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [editingMsg, setEditingMsg] = useState<{ id: string; content: string } | null>(null);
  const [approvalModal, setApprovalModal] = useState<{
    open: boolean;
    msgId: string;
    action: 'APPROVE' | 'REJECT' | null;
  }>({ open: false, msgId: '', action: null });

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const activeConv = conversations.find((c) => getConversationId(c) === activeConvId);

  // Mentor/admin dapat menghapus pesan student di group yang terhubung course
  const canModerate =
    activeConv?.type === 'group' &&
    !!activeConv.group?.courseId &&
    !!user &&
    (user.role === 'MENTOR' || user.role === 'ADMIN' || user.role === 'ROOT_ADMIN');

  const loadConversations = useCallback(async () => {
    if (!token) return;
    try {
      const res = await messageApi.getConversations(token);
      setConversations(res.data ?? []);
    } catch {
      /* silent */
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadConversations();
    if (user) connectSocket(user.id);
  }, [loadConversations, user]);

  useEffect(() => {
    const dmUserId = searchParams.get('dm');
    if (dmUserId) setActiveConvId(`dm_${dmUserId}`);
  }, [searchParams]);

  // Cleanup object URL untuk preview gambar
  useEffect(() => {
    if (!imageFile) {
      setImagePreview(null);
      return;
    }
    const url = URL.createObjectURL(imageFile);
    setImagePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

  // Load messages saat ganti conversation
  useEffect(() => {
    if (!activeConvId || !token) return;
    const conv = conversations.find((c) => getConversationId(c) === activeConvId);
    if (!conv) return;
    let subscribed = true;
    (async () => {
      try {
        const res =
          conv.type === 'dm'
            ? await messageApi.getPrivateMessages(conv.partner!.id, token)
            : await messageApi.getGroupMessages(conv.group!.id, token);
        if (subscribed) setMessages(res.data ?? []);
      } catch {
        /* silent */
      }
    })();
    return () => {
      subscribed = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeConvId, token]);

  // Subscribe socket per conversation aktif
  useEffect(() => {
    if (!activeConvId || !user) return;
    const conv = conversations.find((c) => getConversationId(c) === activeConvId);
    if (!conv) return;
    const socket = getSocket();
    const roomId =
      conv.type === 'dm' ? [user.id, conv.partner!.id].sort().join(':') : conv.group!.id;

    if (conv.type === 'dm') joinDMRoom(roomId);
    else joinGroupRoom(roomId);

    const handleNew = (msg: Message) => {
      if (conv.type === 'dm') {
        const matchDM =
          !msg.groupId &&
          ((msg.senderId === conv.partner!.id && msg.receiverId === user.id) ||
            (msg.senderId === user.id && msg.receiverId === conv.partner!.id));
        if (matchDM) {
          setMessages((prev) => (prev.find((m) => m.id === msg.id) ? prev : [...prev, msg]));
        }
      } else if (msg.groupId === conv.group!.id) {
        setMessages((prev) => (prev.find((m) => m.id === msg.id) ? prev : [...prev, msg]));
      }
      loadConversations();
    };
    const handleUpdate = (msg: Message) =>
      setMessages((prev) => prev.map((m) => (m.id === msg.id ? msg : m)));
    const handleDelete = (data: { id: string }) =>
      setMessages((prev) => prev.filter((m) => m.id !== data.id));

    socket.on('message:new', handleNew);
    socket.on('message:update', handleUpdate);
    socket.on('message:delete', handleDelete);
    return () => {
      if (conv.type === 'dm') leaveDMRoom(roomId);
      else leaveGroupRoom(roomId);
      socket.off('message:new', handleNew);
      socket.off('message:update', handleUpdate);
      socket.off('message:delete', handleDelete);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeConvId, user, loadConversations]);

  // Auto scroll ke bawah saat pesan baru masuk
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSend = async () => {
    if (!token || !activeConv || sending) return;
    if (!input.trim() && !imageFile) return;
    setSending(true);
    try {
      if (editingMsg) {
        const res = await messageApi.updateMessage(editingMsg.id, input.trim(), token);
        if (res.data)
          setMessages((prev) => prev.map((m) => (m.id === editingMsg.id ? res.data! : m)));
        setEditingMsg(null);
        setInput('');
        return;
      }
      if (imageFile) {
        const formData = new FormData();
        formData.append('chatImage', imageFile);
        formData.append('type', 'IMAGE');
        if (input.trim()) formData.append('content', input.trim());
        if (activeConv.type === 'dm') formData.append('receiverId', activeConv.partner!.id);
        if (activeConv.type === 'group') formData.append('groupId', activeConv.group!.id);
        const res = await messageApi.sendMessageWithImage(formData, token);
        if (res.data) {
          const newMsg = res.data;
          setMessages((prev) => (prev.find((m) => m.id === newMsg.id) ? prev : [...prev, newMsg]));
        }
      } else {
        const res = await messageApi.sendMessage(
          {
            content: input.trim(),
            type: 'TEXT',
            receiverId: activeConv.type === 'dm' ? activeConv.partner!.id : undefined,
            groupId: activeConv.type === 'group' ? activeConv.group!.id : undefined,
          },
          token,
        );
        if (res.data) {
          const newMsg = res.data;
          setMessages((prev) => (prev.find((m) => m.id === newMsg.id) ? prev : [...prev, newMsg]));
        }
      }
      setInput('');
      setImageFile(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengirim pesan.');
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!token || !confirm('Hapus pesan ini?')) return;
    try {
      await messageApi.deleteMessage(id, token);
    } catch {
      toast.error('Gagal menghapus pesan.');
    }
  };

  const handleClearChat = async () => {
    if (!token || !activeConv || !confirm('Hapus seluruh riwayat percakapan ini dari sisi kamu?')) {
      return;
    }
    try {
      if (activeConv.type === 'dm') {
        await messageApi.clearChat({ partnerId: activeConv.partner!.id }, token);
      } else {
        await messageApi.clearChat({ groupId: activeConv.group!.id }, token);
      }
      setMessages([]);
      loadConversations();
      toast.success('Riwayat percakapan dibersihkan.');
    } catch {
      toast.error('Gagal membersihkan percakapan.');
    }
  };

  const handleConfirmApproval = async () => {
    if (!token || !approvalModal.action || !approvalModal.msgId) return;
    try {
      await messageApi.handleApprovalAction(approvalModal.msgId, approvalModal.action, token);
      toast.success('Permintaan diproses.');
      setApprovalModal({ open: false, msgId: '', action: null });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memproses permintaan.');
    }
  };

  const startNewDM = (partner: UserProfile) => {
    setIsNewConvOpen(false);
    const existing = conversations.find((c) => c.type === 'dm' && c.partner?.id === partner.id);
    if (existing) {
      setActiveConvId(getConversationId(existing));
      return;
    }
    const tempConv: Conversation = {
      type: 'dm',
      partner,
      unreadCount: 0,
      lastMessage: { content: 'Belum ada pesan', createdAt: new Date().toISOString() },
    };
    setConversations((prev) => [tempConv, ...prev]);
    setActiveConvId(`dm_${partner.id}`);
  };

  const filteredConvs = conversations.filter((c) => {
    const q = convSearch.toLowerCase();
    const name = c.type === 'group' ? c.group?.name : c.partner?.name || c.partner?.email;
    return !q || name?.toLowerCase().includes(q);
  });

  if (isLoading) return <PageLoader />;

  return (
    <div className="fixed top-16 left-0 right-0 bottom-0 flex overflow-hidden bg-[var(--bg-base)] z-10">
      {/* Backdrop overlay (tablet/mobile) saat sidebar terbuka */}
      {sidebarOpen && (
        <div
          className="lg:hidden absolute inset-0 z-[15] bg-black/30"
          onClick={() => setSidebarOpen(false)}
          aria-hidden
        />
      )}

      {/* Sidebar — off-canvas (absolute) di layar kecil agar tidak menggencet
          area chat; in-flow (relative) mulai lg. */}
      <aside
        className={cn(
          'absolute lg:relative top-0 left-0 z-20 h-full w-80 max-w-[85%] flex-shrink-0 bg-white border-r border-[var(--border-subtle)] flex flex-col transition-transform duration-200',
          sidebarOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full lg:translate-x-0',
        )}
      >
        <div className="px-4 pt-5 pb-4 border-b border-[var(--border-subtle)] flex-shrink-0">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-xl font-bold text-[var(--text-primary)]">Pesan</h1>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsNewConvOpen(true)}
                className="p-2 rounded-full bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:bg-[var(--primary)] hover:text-white transition-colors cursor-pointer"
                title="Mulai percakapan baru"
                aria-label="Mulai percakapan baru"
              >
                <HiOutlinePlusCircle className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="lg:hidden p-2 rounded-full hover:bg-[var(--bg-elevated)] cursor-pointer"
                aria-label="Tutup daftar"
              >
                <HiOutlineXMark className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="relative">
            <HiOutlineMagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)]" />
            <input
              type="text"
              placeholder="Cari percakapan…"
              value={convSearch}
              onChange={(e) => setConvSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 text-sm rounded-xl bg-[var(--bg-elevated)] border-none text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          {filteredConvs.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center py-8">
              <HiOutlineChatBubbleLeftRight
                className="w-10 h-10 text-[var(--text-muted)] mb-3 opacity-40"
                aria-hidden
              />
              <p className="text-sm text-[var(--text-muted)]">Belum ada percakapan</p>
            </div>
          ) : (
            filteredConvs.map((conv) => (
              <ConversationItem
                key={getConversationId(conv)}
                conv={conv}
                active={activeConvId === getConversationId(conv)}
                onClick={() => {
                  setActiveConvId(getConversationId(conv));
                  setSidebarOpen(false);
                }}
              />
            ))
          )}
        </div>
      </aside>

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0 bg-[var(--bg-base)]">
        {!activeConv ? (
          <EmptyChat onOpenSidebar={() => setSidebarOpen(true)} />
        ) : (
          <>
            <ChatHeader
              conv={activeConv}
              onShowProfile={(uid) => setProfileModal({ open: true, userId: uid })}
              onOpenGroupMembers={() => setIsGroupMembersOpen(true)}
              onOpenSidebar={() => setSidebarOpen(true)}
              onClearChat={handleClearChat}
            />

            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
              {messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full opacity-50">
                  <div className="w-16 h-16 bg-slate-200 rounded-full flex items-center justify-center mb-3">
                    <HiOutlineChatBubbleLeftRight className="w-8 h-8 text-slate-400" />
                  </div>
                  <p className="text-slate-500 font-medium">Mulai percakapan sekarang.</p>
                </div>
              ) : (
                messages.map((msg) => (
                  <MessageBubble
                    key={msg.id}
                    msg={msg}
                    isOwn={msg.senderId === user?.id}
                    canModeratorDelete={
                      canModerate && msg.senderId !== user?.id && msg.sender?.role === 'STUDENT'
                    }
                    currentUserId={user!.id}
                    onDelete={handleDelete}
                    onEdit={(id, content) => {
                      setEditingMsg({ id, content });
                      setInput(content);
                      textareaRef.current?.focus();
                    }}
                    onAction={(id, action) => setApprovalModal({ open: true, msgId: id, action })}
                    onShowProfile={(uid) => setProfileModal({ open: true, userId: uid })}
                  />
                ))
              )}
              <div ref={messagesEndRef} className="h-4" />
            </div>

            <ChatComposer
              input={input}
              setInput={setInput}
              imageFile={imageFile}
              imagePreview={imagePreview}
              setImageFile={setImageFile}
              editingMsg={editingMsg}
              setEditingMsg={setEditingMsg}
              sending={sending}
              fileInputRef={fileInputRef}
              textareaRef={textareaRef}
              onSend={handleSend}
            />
          </>
        )}
      </div>

      <Modal
        isOpen={approvalModal.open}
        onClose={() => setApprovalModal({ open: false, msgId: '', action: null })}
        title={approvalModal.action === 'APPROVE' ? 'Setujui permintaan' : 'Tolak permintaan'}
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)]">
            {approvalModal.action === 'APPROVE'
              ? 'Pengguna terkait akan menerima akses yang diminta.'
              : 'Pengguna akan diberi tahu bahwa permintaan ditolak.'}
          </p>
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              variant="ghost"
              onClick={() => setApprovalModal({ open: false, msgId: '', action: null })}
            >
              Batal
            </Button>
            <Button
              onClick={handleConfirmApproval}
              className={
                approvalModal.action === 'APPROVE'
                  ? 'bg-green-600 hover:bg-green-700 text-white'
                  : 'bg-red-600 hover:bg-red-700 text-white'
              }
            >
              Ya, {approvalModal.action === 'APPROVE' ? 'setujui' : 'tolak'}
            </Button>
          </div>
        </div>
      </Modal>

      <NewConversationModal
        isOpen={isNewConvOpen}
        onClose={() => setIsNewConvOpen(false)}
        onSelect={startNewDM}
        token={token ?? ''}
      />

      {activeConv?.type === 'group' && (
        <GroupMembersModal
          isOpen={isGroupMembersOpen}
          onClose={(profileId) => {
            setIsGroupMembersOpen(false);
            if (profileId) setProfileModal({ open: true, userId: profileId });
          }}
          groupId={activeConv.group!.id}
          token={token ?? ''}
        />
      )}

      <UserProfileModal
        isOpen={profileModal.open}
        onClose={() => setProfileModal({ open: false, userId: '' })}
        userId={profileModal.userId}
        token={token ?? ''}
      />
    </div>
  );
}

/* ─────────── Sub komponen ─────────── */

function EmptyChat({ onOpenSidebar }: { onOpenSidebar: () => void }) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center p-8 bg-slate-50/50">
      <div className="w-24 h-24 rounded-full bg-[var(--primary)]/10 flex items-center justify-center mb-6">
        <HiOutlineChatBubbleLeftRight className="w-12 h-12 text-[var(--primary)]" aria-hidden />
      </div>
      <h2 className="text-2xl font-bold text-[var(--text-primary)] mb-3">
        Forum komunikasi HIMSIKA
      </h2>
      <p className="text-[var(--text-secondary)] max-w-md">
        Pilih percakapan di sidebar atau mulai obrolan baru untuk berdiskusi dengan mentor maupun
        student lain.
      </p>
      <button
        type="button"
        onClick={onOpenSidebar}
        className="lg:hidden mt-6 px-6 py-3 bg-[var(--primary)] text-white font-medium rounded-xl shadow-md"
      >
        Buka daftar pesan
      </button>
    </div>
  );
}

interface ConvItemProps {
  conv: Conversation;
  active: boolean;
  onClick: () => void;
}

function ConversationItem({ conv, active, onClick }: ConvItemProps) {
  const isGroup = conv.type === 'group';
  const name = isGroup ? conv.group?.name : conv.partner?.name || conv.partner?.email;

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'w-full text-left flex items-center gap-3 px-3 py-3 rounded-xl transition-all cursor-pointer',
        active
          ? 'bg-[var(--primary)]/10 border border-[var(--primary)]/20'
          : 'hover:bg-[var(--bg-elevated)] border border-transparent',
      )}
    >
      <div className="relative flex-shrink-0">
        {isGroup ? (
          <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center">
            <HiOutlineUsers className="w-5 h-5 text-slate-500" aria-hidden />
          </div>
        ) : (
          <>
            <Avatar name={name || '?'} src={conv.partner?.avatarUrl} size="md" />
            <span
              className={cn(
                'absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white',
                roleBadgeColor(conv.partner?.role),
              )}
              aria-hidden
            />
          </>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-1">
          <p className="text-sm font-semibold text-[var(--text-primary)] truncate">{name}</p>
          <span className="text-[10px] text-[var(--text-muted)] flex-shrink-0">
            {conv.lastMessage?.createdAt ? formatRelativeTime(conv.lastMessage.createdAt) : ''}
          </span>
        </div>
        <div className="flex items-center justify-between gap-1 mt-0.5">
          <p className="text-xs text-[var(--text-muted)] truncate">
            {conv.lastMessage?.type === 'IMAGE'
              ? 'Foto'
              : conv.lastMessage?.type === 'APPROVAL_REQUEST'
                ? 'Permintaan persetujuan'
                : conv.lastMessage?.content || 'Belum ada pesan'}
          </p>
          {conv.unreadCount > 0 && (
            <span className="flex-shrink-0 w-5 h-5 rounded-full bg-[var(--primary)] text-white text-[10px] font-bold flex items-center justify-center">
              {conv.unreadCount > 9 ? '9+' : conv.unreadCount}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}

interface ChatHeaderProps {
  conv: Conversation;
  onShowProfile: (userId: string) => void;
  onOpenGroupMembers: () => void;
  onOpenSidebar: () => void;
  onClearChat: () => void;
}

function ChatHeader({
  conv,
  onShowProfile,
  onOpenGroupMembers,
  onOpenSidebar,
  onClearChat,
}: ChatHeaderProps) {
  const isGroup = conv.type === 'group';

  return (
    <div className="h-16 px-4 sm:px-6 bg-white border-b border-[var(--border-subtle)] flex items-center gap-4 flex-shrink-0 shadow-sm z-10">
      <button
        type="button"
        onClick={onOpenSidebar}
        aria-label="Buka daftar pesan"
        className="lg:hidden p-2 -ml-2 rounded-lg hover:bg-slate-100 cursor-pointer"
      >
        <HiOutlineBars3 className="w-6 h-6" />
      </button>

      {isGroup ? (
        <div className="w-10 h-10 rounded-full bg-[var(--primary)]/10 flex items-center justify-center text-[var(--primary)]">
          <HiOutlineUsers className="w-5 h-5" aria-hidden />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => conv.partner?.id && onShowProfile(conv.partner.id)}
          className="hover:opacity-80 transition-opacity cursor-pointer"
          aria-label={`Profil ${conv.partner?.name}`}
        >
          <Avatar name={conv.partner?.name || '?'} src={conv.partner?.avatarUrl} size="md" />
        </button>
      )}

      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={() => (isGroup ? onOpenGroupMembers() : onShowProfile(conv.partner?.id ?? ''))}
          className="font-bold text-[var(--text-primary)] leading-tight hover:underline cursor-pointer truncate text-left w-full"
        >
          {isGroup ? conv.group?.name : conv.partner?.name}
        </button>
        {!isGroup && (
          <p className="text-xs text-[var(--text-muted)] font-medium">
            {formatRole(conv.partner?.role)}
          </p>
        )}
      </div>

      <Dropdown
        align="right"
        width="w-52"
        trigger={
          <span className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer block">
            <HiEllipsisVertical className="w-6 h-6" />
          </span>
        }
      >
        {isGroup && <DropdownItem onClick={onOpenGroupMembers}>Lihat peserta grup</DropdownItem>}
        <DropdownItem danger onClick={onClearChat}>
          Bersihkan percakapan
        </DropdownItem>
      </Dropdown>
    </div>
  );
}

interface MessageBubbleProps {
  msg: Message;
  isOwn: boolean;
  canModeratorDelete?: boolean;
  currentUserId: string;
  onDelete: (id: string) => void;
  onEdit: (id: string, content: string) => void;
  onAction: (id: string, action: 'APPROVE' | 'REJECT') => void;
  onShowProfile: (id: string) => void;
}

function MessageBubble({
  msg,
  isOwn,
  canModeratorDelete,
  currentUserId,
  onDelete,
  onEdit,
  onAction,
  onShowProfile,
}: MessageBubbleProps) {
  const isApproval = msg.type === 'APPROVAL_REQUEST';
  const meta = (msg.metadata as ApprovalMetadata | undefined) ?? {};
  const canEdit = isOwn && msg.type !== 'IMAGE' && !isApproval;
  const canDelete = !isApproval && (isOwn || canModeratorDelete);

  return (
    <div
      className={cn(
        'flex gap-2.5 group',
        isOwn && 'flex-row-reverse',
        msg.id.includes('temp-') && 'opacity-70',
      )}
    >
      {!isOwn && (
        <button
          type="button"
          onClick={() => msg.sender?.id && onShowProfile(msg.sender.id)}
          className="cursor-pointer flex-shrink-0 mt-auto hover:opacity-80 transition-opacity"
          aria-label={`Profil ${msg.sender?.name}`}
        >
          <Avatar
            name={msg.sender?.name || msg.sender?.email || '?'}
            src={msg.sender?.avatarUrl}
            size="sm"
          />
        </button>
      )}

      <div
        className={cn(
          'max-w-[85%] sm:max-w-[75%] lg:max-w-[70%] flex flex-col min-w-0',
          isOwn ? 'items-end' : 'items-start',
        )}
      >
        {!isOwn && (
          <button
            type="button"
            className="text-[11px] font-semibold text-[var(--text-muted)] mb-1 px-1 cursor-pointer hover:underline"
            onClick={() => msg.sender?.id && onShowProfile(msg.sender.id)}
          >
            {msg.sender?.name}
          </button>
        )}

        <div className="relative">
          <div
            className={cn(
              'rounded-2xl overflow-hidden',
              isOwn
                ? 'bg-[var(--primary)] text-white rounded-tr-sm'
                : 'bg-[var(--bg-elevated)] text-[var(--text-primary)] rounded-tl-sm border border-[var(--border-subtle)]',
            )}
          >
            {msg.type === 'IMAGE' && msg.attachments?.[0]?.url && (
              <Image
                src={getImageUrl(msg.attachments[0].url) ?? ''}
                alt="Lampiran"
                width={400}
                height={300}
                className="w-full max-w-sm h-auto object-cover"
              />
            )}

            {isApproval ? (
              <ApprovalCard
                msg={msg}
                meta={meta}
                currentUserId={currentUserId}
                onAction={onAction}
              />
            ) : (
              msg.content && (
                <div className="px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words">
                  {msg.content}
                </div>
              )
            )}
          </div>
        </div>

        <div className={cn('flex items-center gap-1.5 mt-1 px-1', isOwn && 'flex-row-reverse')}>
          <span className="text-[10px] text-[var(--text-muted)]">
            {formatRelativeTime(msg.createdAt)}
          </span>
          {isOwn && msg.updatedAt && msg.updatedAt !== msg.createdAt && (
            <span className="text-[9px] text-[var(--text-muted)] italic">(diedit)</span>
          )}
          {/* Aksi pesan: selalu tampil di sentuh (mobile/tablet), reveal saat
              hover di desktop. In-flow agar tidak overflow di layar sempit. */}
          {(canEdit || canDelete) && (
            <span className="flex items-center gap-0.5 transition-opacity lg:opacity-0 lg:group-hover:opacity-100 lg:focus-within:opacity-100">
              {canEdit && (
                <button
                  type="button"
                  onClick={() => onEdit(msg.id, msg.content || '')}
                  className="p-1 rounded-lg text-[var(--text-muted)] hover:text-blue-500 hover:bg-blue-50 transition-colors cursor-pointer"
                  title="Ubah pesan"
                  aria-label="Ubah pesan"
                >
                  <HiOutlinePencil className="w-3.5 h-3.5" />
                </button>
              )}
              {canDelete && (
                <button
                  type="button"
                  onClick={() => onDelete(msg.id)}
                  className="p-1 rounded-lg text-[var(--text-muted)] hover:text-red-500 hover:bg-red-50 transition-colors cursor-pointer"
                  title="Hapus pesan"
                  aria-label="Hapus pesan"
                >
                  <HiOutlineTrash className="w-3.5 h-3.5" />
                </button>
              )}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

interface ApprovalCardProps {
  msg: Message;
  meta: ApprovalMetadata;
  currentUserId: string;
  onAction: (id: string, action: 'APPROVE' | 'REJECT') => void;
}

function ApprovalCard({ msg, meta, currentUserId, onAction }: ApprovalCardProps) {
  return (
    <div className="p-4 bg-orange-50 border border-orange-200 text-slate-800 rounded-xl m-1 max-w-full sm:min-w-[250px]">
      <h4 className="font-bold text-sm mb-1">{meta.requestType || 'Permintaan persetujuan'}</h4>
      <p className="text-xs mb-3">{msg.content}</p>
      {meta.status === 'PENDING' ? (
        msg.receiverId === currentUserId ? (
          <div className="flex gap-2 mt-2">
            <button
              type="button"
              onClick={() => onAction(msg.id, 'APPROVE')}
              className="flex-1 py-1.5 bg-green-600 text-white text-xs font-semibold rounded hover:bg-green-700 cursor-pointer"
            >
              Setujui
            </button>
            <button
              type="button"
              onClick={() => onAction(msg.id, 'REJECT')}
              className="flex-1 py-1.5 bg-red-600 text-white text-xs font-semibold rounded hover:bg-red-700 cursor-pointer"
            >
              Tolak
            </button>
          </div>
        ) : (
          <div className="text-xs text-orange-600 font-semibold bg-orange-100 py-1.5 text-center rounded">
            Menunggu persetujuan
          </div>
        )
      ) : (
        <div
          className={cn(
            'text-xs font-semibold py-1.5 text-center rounded text-white',
            meta.status === 'APPROVED' ? 'bg-green-600' : 'bg-red-600',
          )}
        >
          {meta.status === 'APPROVED' ? 'Disetujui' : 'Ditolak'}
        </div>
      )}
    </div>
  );
}

interface ChatComposerProps {
  input: string;
  setInput: (value: string) => void;
  imageFile: File | null;
  imagePreview: string | null;
  setImageFile: (file: File | null) => void;
  editingMsg: { id: string; content: string } | null;
  setEditingMsg: (m: null) => void;
  sending: boolean;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  onSend: () => void;
}

function ChatComposer({
  input,
  setInput,
  imageFile,
  imagePreview,
  setImageFile,
  editingMsg,
  setEditingMsg,
  sending,
  fileInputRef,
  textareaRef,
  onSend,
}: ChatComposerProps) {
  return (
    <div className="px-4 sm:px-6 py-4 bg-white border-t border-[var(--border-subtle)] flex-shrink-0">
      {imageFile && imagePreview && (
        <div className="mb-3 flex items-center gap-3 p-2 bg-slate-50 border border-slate-200 rounded-xl w-max">
          <Image
            src={imagePreview}
            alt="Preview"
            width={48}
            height={48}
            className="w-12 h-12 rounded object-cover"
            unoptimized
          />
          <span className="text-xs font-medium text-slate-700 truncate max-w-[150px]">
            {imageFile.name}
          </span>
          <button
            type="button"
            onClick={() => setImageFile(null)}
            className="p-1 hover:bg-slate-200 rounded text-slate-500 cursor-pointer"
            aria-label="Hapus lampiran"
          >
            <HiOutlineXMark />
          </button>
        </div>
      )}

      <div className="flex items-end gap-2 sm:gap-3">
        {editingMsg && (
          <button
            type="button"
            onClick={() => {
              setEditingMsg(null);
              setInput('');
            }}
            className="p-2.5 sm:p-3 mb-0.5 rounded-xl bg-slate-100 text-slate-500 hover:bg-slate-200 transition-colors cursor-pointer shrink-0"
            title="Batal ubah"
            aria-label="Batal ubah"
          >
            <HiOutlineXMark className="w-6 h-6" />
          </button>
        )}

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={!!editingMsg}
          aria-label="Lampirkan gambar"
          className="p-2.5 sm:p-3 mb-0.5 rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-[var(--primary)] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
        >
          <HiOutlinePhoto className="w-6 h-6" />
          <input
            type="file"
            ref={fileInputRef}
            hidden
            accept="image/*"
            onChange={(e) => {
              const file = e.target.files?.[0] ?? null;
              setImageFile(file);
              e.target.value = '';
            }}
          />
        </button>

        <textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              onSend();
            }
          }}
          placeholder={editingMsg ? 'Ubah pesan…' : 'Tulis pesan…'}
          rows={1}
          className="flex-1 px-5 py-3.5 rounded-2xl text-[15px] bg-slate-50 text-slate-800 placeholder-slate-400 border border-slate-200 focus:outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--primary)]/10 transition-all resize-none max-h-32"
          style={{ minHeight: 52 }}
        />

        <button
          type="button"
          onClick={onSend}
          disabled={(!input.trim() && !imageFile) || sending}
          className={cn(
            'p-2.5 sm:p-3 mb-0.5 rounded-xl text-white disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md cursor-pointer shrink-0',
            editingMsg
              ? 'bg-green-500 hover:bg-green-600'
              : 'bg-[var(--primary)] hover:bg-[var(--primary-hover)]',
          )}
          aria-label={editingMsg ? 'Simpan perubahan' : 'Kirim pesan'}
        >
          {editingMsg ? (
            <HiOutlineCheckCircle className="w-6 h-6" />
          ) : (
            <HiOutlinePaperAirplane className="w-6 h-6 -rotate-45 ml-1 mb-1" />
          )}
        </button>
      </div>
    </div>
  );
}

interface UserProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
  token: string;
}

function UserProfileModal({ isOpen, onClose, userId, token }: UserProfileModalProps) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isOpen || !userId) return;
    setLoading(true);
    messageApi
      .getUserProfile(userId, token)
      .then((res) => setProfile(res.data ?? null))
      .catch(() => toast.error('Gagal memuat profil pengguna.'))
      .finally(() => setLoading(false));
  }, [isOpen, userId, token]);

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Profil pengguna" size="sm">
      {loading ? (
        <div className="py-8">
          <PageLoader />
        </div>
      ) : profile ? (
        <div className="flex flex-col items-center text-center">
          <Avatar
            name={profile.name || profile.email}
            src={profile.avatarUrl}
            size="lg"
            className="w-24 h-24 text-2xl mb-4"
          />
          <h2 className="text-xl font-bold text-slate-800">{profile.name}</h2>
          <p className="text-sm font-medium text-slate-500 mb-1">{profile.email}</p>
          <div
            className={cn(
              'inline-block px-3 py-1 mt-2 mb-4 rounded-full text-xs font-bold uppercase tracking-wide shadow-sm text-white',
              roleBadgeColor(profile.role),
            )}
          >
            {formatRole(profile.role)}
          </div>

          {profile.bio && (
            <div className="w-full text-left mt-2 p-3 bg-slate-50 rounded-xl border border-slate-100">
              <p className="text-sm text-slate-700 italic">{profile.bio}</p>
            </div>
          )}

          {(profile.linkedinUrl || profile.githubUrl || profile.portfolioUrl) && (
            <div className="flex gap-3 mt-5">
              {profile.linkedinUrl && (
                <a
                  href={profile.linkedinUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm font-semibold text-blue-600 hover:underline"
                >
                  LinkedIn
                </a>
              )}
              {profile.githubUrl && (
                <a
                  href={profile.githubUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm font-semibold text-gray-800 hover:underline"
                >
                  GitHub
                </a>
              )}
              {profile.portfolioUrl && (
                <a
                  href={profile.portfolioUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm font-semibold text-teal-600 hover:underline"
                >
                  Portfolio
                </a>
              )}
            </div>
          )}
        </div>
      ) : (
        <p className="text-center text-sm text-slate-500 py-4">Profil tidak ditemukan.</p>
      )}
    </Modal>
  );
}

interface NewConversationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (user: UserProfile) => void;
  token: string;
}

function NewConversationModal({ isOpen, onClose, onSelect, token }: NewConversationModalProps) {
  const [search, setSearch] = useState('');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(false);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    messageApi
      .getUsers(token)
      .then((res) => setUsers(res.data ?? []))
      .catch(() => toast.error('Gagal memuat daftar pengguna.'))
      .finally(() => setLoading(false));
  }, [isOpen, token]);

  const handleSearch = async (q: string) => {
    setSearch(q);
    if (!q) {
      setLoading(true);
      const res = await messageApi.getUsers(token).catch(() => null);
      setUsers(res?.data ?? []);
      setLoading(false);
      setShowAll(false);
      return;
    }
    setLoading(true);
    try {
      const res = await messageApi.searchUsers(q, token);
      setUsers(res.data ?? []);
      setShowAll(true);
    } catch {
      toast.error('Pencarian gagal.');
    } finally {
      setLoading(false);
    }
  };

  const ADMIN_ROLES: Role[] = ['ROOT_ADMIN', 'ADMIN'];
  const displayUsers =
    !showAll && !search ? users.filter((u) => ADMIN_ROLES.includes(u.role)) : users;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Mulai percakapan baru" size="sm">
      <div className="space-y-3">
        <div className="relative">
          <HiOutlineMagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
          <input
            type="text"
            autoFocus
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
            placeholder="Cari nama atau email pengguna…"
            className="w-full pl-9 pr-4 py-2 bg-slate-100 border-none rounded-xl text-sm focus:ring-2 focus:ring-[var(--primary)]/30"
          />
        </div>

        <div className="max-h-[50vh] overflow-y-auto">
          {loading ? (
            <p className="p-4 text-center text-sm text-slate-500">Memuat…</p>
          ) : displayUsers.length === 0 ? (
            <p className="p-4 text-center text-sm text-slate-500">Tidak ada pengguna ditemukan.</p>
          ) : (
            <div className="space-y-1">
              {displayUsers.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => onSelect(u)}
                  className="w-full flex items-center gap-3 p-2 hover:bg-slate-50 rounded-xl text-left cursor-pointer"
                >
                  <Avatar name={u.name || u.email} src={u.avatarUrl} size="sm" />
                  <div>
                    <p className="text-sm font-semibold text-slate-800">{u.name}</p>
                    <p className="text-xs text-slate-500">{formatRole(u.role)}</p>
                  </div>
                </button>
              ))}

              {!showAll && !search && users.length > displayUsers.length && (
                <button
                  type="button"
                  onClick={() => setShowAll(true)}
                  className="w-full mt-2 py-2 text-sm text-[var(--primary)] font-semibold hover:bg-slate-50 rounded-lg text-center cursor-pointer"
                >
                  Tampilkan semua pengguna
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

interface GroupMembersModalProps {
  isOpen: boolean;
  onClose: (profileId?: string) => void;
  groupId: string;
  token: string;
}

function GroupMembersModal({ isOpen, onClose, groupId, token }: GroupMembersModalProps) {
  const [members, setMembers] = useState<{ user: UserProfile; joinedAt: string }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isOpen || !groupId) return;
    setLoading(true);
    messageApi
      .getGroupMembers(groupId, token)
      .then((res) => setMembers(res.data ?? []))
      .catch(() => toast.error('Gagal memuat peserta grup.'))
      .finally(() => setLoading(false));
  }, [isOpen, groupId, token]);

  return (
    <Modal isOpen={isOpen} onClose={() => onClose()} title="Peserta grup" size="sm">
      {loading ? (
        <p className="p-4 text-center text-sm text-slate-500">Memuat…</p>
      ) : members.length === 0 ? (
        <p className="p-4 text-center text-sm text-slate-500">Belum ada peserta.</p>
      ) : (
        <div className="space-y-1 max-h-[60vh] overflow-y-auto">
          {members.map((m) => (
            <button
              key={m.user.id}
              type="button"
              onClick={() => onClose(m.user.id)}
              className="w-full flex items-center gap-3 p-2 hover:bg-slate-50 rounded-xl text-left cursor-pointer"
            >
              <Avatar name={m.user.name || m.user.email} src={m.user.avatarUrl} size="sm" />
              <div>
                <p className="text-sm font-semibold text-slate-800">{m.user.name}</p>
                <p className="text-xs text-slate-500">{formatRole(m.user.role)}</p>
              </div>
            </button>
          ))}
        </div>
      )}
    </Modal>
  );
}
