'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  HiOutlineEllipsisVertical,
  HiOutlineExclamationTriangle,
  HiOutlineMagnifyingGlass,
  HiOutlinePencilSquare,
  HiOutlinePlusCircle,
  HiOutlineShieldCheck,
  HiOutlineTrash,
  HiOutlineUserMinus,
  HiOutlineUserPlus,
  HiOutlineUsers,
} from 'react-icons/hi2';
import toast from 'react-hot-toast';
import Avatar from '@/components/ui/Avatar';
import Badge, { type BadgeVariant } from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import EmptyState from '@/components/ui/EmptyState';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import { PageLoader } from '@/components/ui/Spinner';
import { apiClient } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';
import type { ApiResponse, Role, User, UserStatus } from '@/types';

type TabKey = 'ALL' | 'ADMIN' | 'MENTOR' | 'STUDENT' | 'INACTIVE';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'ALL', label: 'Semua' },
  { key: 'ADMIN', label: 'Admin' },
  { key: 'MENTOR', label: 'Mentor' },
  { key: 'STUDENT', label: 'Student' },
  { key: 'INACTIVE', label: 'Non-aktif' },
];

const ROLE_BADGE: Record<Role, BadgeVariant> = {
  ROOT_ADMIN: 'error',
  ADMIN: 'error',
  MENTOR: 'accent',
  STUDENT: 'info',
};

const ROLE_LABEL: Record<Role, string> = {
  ROOT_ADMIN: 'Super Admin',
  ADMIN: 'Admin',
  MENTOR: 'Mentor',
  STUDENT: 'Student',
};

const STATUS_BADGE: Record<UserStatus, BadgeVariant> = {
  ACTIVE: 'success',
  PENDING: 'warning',
  INACTIVE: 'default',
};

const STATUS_LABEL: Record<UserStatus, string> = {
  ACTIVE: 'Aktif',
  PENDING: 'Menunggu aktivasi',
  INACTIVE: 'Non-aktif',
};

export default function AdminAccountsPage() {
  const { user: currentUser, token } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [tab, setTab] = useState<TabKey>('ALL');
  const [search, setSearch] = useState('');

  // Modal create
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState<{ email: string; role: Role }>({
    email: '',
    role: 'STUDENT',
  });
  const [creating, setCreating] = useState(false);

  // Modal change role
  const [roleTarget, setRoleTarget] = useState<User | null>(null);
  const [newRole, setNewRole] = useState<Role>('STUDENT');
  const [changingRole, setChangingRole] = useState(false);

  // Modal konfirmasi
  const [confirmDeactivate, setConfirmDeactivate] = useState<User | null>(null);
  const [deactivating, setDeactivating] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<User | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchUsers = useCallback(async () => {
    if (!token) return;
    try {
      const res = await apiClient<ApiResponse<User[]>>('/users', { token });
      setUsers(res.data ?? []);
    } catch {
      toast.error('Gagal memuat data akun.');
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const filtered = useMemo(() => {
    let result = users;
    if (tab === 'INACTIVE') {
      result = result.filter((u) => u.status !== 'ACTIVE');
    } else if (tab !== 'ALL') {
      result = result.filter((u) => u.role === tab);
    }
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (u) => u.name?.toLowerCase().includes(q) || u.email.toLowerCase().includes(q),
      );
    }
    return result;
  }, [users, tab, search]);

  const counts = useMemo<Record<TabKey, number>>(
    () => ({
      ALL: users.length,
      ADMIN: users.filter((u) => u.role === 'ADMIN').length,
      MENTOR: users.filter((u) => u.role === 'MENTOR').length,
      STUDENT: users.filter((u) => u.role === 'STUDENT').length,
      INACTIVE: users.filter((u) => u.status !== 'ACTIVE').length,
    }),
    [users],
  );

  const handleCreate = async () => {
    if (!token || !createForm.email) return;
    setCreating(true);
    try {
      await apiClient<ApiResponse>('/users', {
        method: 'POST',
        token,
        body: JSON.stringify(createForm),
      });
      toast.success('Akun dibuat. User akan mengaktivasi sendiri lewat email.');
      setShowCreate(false);
      setCreateForm({ email: '', role: 'STUDENT' });
      fetchUsers();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal membuat akun.');
    } finally {
      setCreating(false);
    }
  };

  const handleChangeRole = async () => {
    if (!token || !roleTarget) return;
    setChangingRole(true);
    try {
      await apiClient<ApiResponse>(`/users/${roleTarget.id}/role`, {
        method: 'PATCH',
        token,
        body: JSON.stringify({ role: newRole }),
      });
      toast.success('Role akun berhasil diperbarui.');
      setRoleTarget(null);
      fetchUsers();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengubah role.');
    } finally {
      setChangingRole(false);
    }
  };

  const handleActivate = async (id: string) => {
    if (!token) return;
    try {
      await apiClient<ApiResponse>(`/users/${id}/activate`, { method: 'PATCH', token });
      toast.success('Akun diaktifkan.');
      fetchUsers();
    } catch {
      toast.error('Gagal mengaktifkan akun.');
    }
  };

  const handleDeactivate = async () => {
    if (!token || !confirmDeactivate) return;
    setDeactivating(true);
    try {
      await apiClient<ApiResponse>(`/users/${confirmDeactivate.id}/deactivate`, {
        method: 'PATCH',
        token,
      });
      toast.success('Akun dinonaktifkan.');
      setConfirmDeactivate(null);
      fetchUsers();
    } catch {
      toast.error('Gagal menonaktifkan akun.');
    } finally {
      setDeactivating(false);
    }
  };

  const handleDelete = async () => {
    if (!token || !confirmDelete) return;
    setDeleting(true);
    try {
      await apiClient<ApiResponse>(`/users/${confirmDelete.id}`, { method: 'DELETE', token });
      toast.success('Akun dihapus.');
      setConfirmDelete(null);
      fetchUsers();
    } catch {
      toast.error('Gagal menghapus akun.');
    } finally {
      setDeleting(false);
    }
  };

  if (isLoading) return <PageLoader />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 animate-slide-up">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Kelola akun</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            {users.length} akun terdaftar di sistem.
          </p>
        </div>
        <Button onClick={() => setShowCreate(true)}>
          <HiOutlinePlusCircle className="w-4 h-4" /> Buat akun
        </Button>
      </div>

      <Input
        placeholder="Cari nama atau email…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        leftIcon={<HiOutlineMagnifyingGlass />}
      />

      <div className="flex gap-1 flex-wrap">
        {TABS.map((t) => {
          const isActive = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={cn(
                'px-3 py-1.5 rounded-lg text-sm font-medium transition-all cursor-pointer',
                isActive
                  ? 'bg-[var(--primary)] text-white'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]',
              )}
            >
              {t.label}
              <span
                className={cn(
                  'ml-1.5 text-xs px-1.5 py-0.5 rounded-full',
                  isActive ? 'bg-white/20' : 'bg-[var(--bg-elevated)]',
                )}
              >
                {counts[t.key]}
              </span>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<HiOutlineUsers className="w-8 h-8" />}
          title="Tidak ada akun"
          description={
            search
              ? 'Tidak ada akun yang cocok dengan pencarianmu.'
              : 'Belum ada akun di kategori ini.'
          }
        />
      ) : (
        <>
          {/* Tabel (desktop) */}
          <div className="hidden md:block rounded-xl border border-[var(--border-subtle)] bg-white shadow-[var(--shadow-sm)] overflow-hidden">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60">
                  <th className="text-left text-xs font-semibold text-[var(--text-muted)] px-5 py-3 uppercase tracking-wider w-[45%]">
                    Akun
                  </th>
                  <th className="text-left text-xs font-semibold text-[var(--text-muted)] px-5 py-3 uppercase tracking-wider w-[20%]">
                    Role
                  </th>
                  <th className="text-left text-xs font-semibold text-[var(--text-muted)] px-5 py-3 uppercase tracking-wider w-[20%]">
                    Status
                  </th>
                  <th className="px-5 py-3 w-[15%]" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((u) => (
                  <tr
                    key={u.id}
                    className="border-b border-[var(--border-subtle)] last:border-0 hover:bg-[var(--bg-elevated)]/40 transition-colors"
                  >
                    <td className="px-5 py-3">
                      <AccountCell user={u} />
                    </td>
                    <td className="px-5 py-3">
                      <Badge variant={ROLE_BADGE[u.role]}>{ROLE_LABEL[u.role]}</Badge>
                    </td>
                    <td className="px-5 py-3">
                      <Badge variant={STATUS_BADGE[u.status]}>{STATUS_LABEL[u.status]}</Badge>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <UserActionsMenu
                        user={u}
                        currentUserId={currentUser?.id ?? ''}
                        currentUserRole={currentUser?.role ?? 'STUDENT'}
                        onChangeRole={(t) => {
                          setRoleTarget(t);
                          setNewRole(t.role);
                        }}
                        onActivate={handleActivate}
                        onDeactivate={(id) =>
                          setConfirmDeactivate(users.find((x) => x.id === id) ?? null)
                        }
                        onDelete={(id) => setConfirmDelete(users.find((x) => x.id === id) ?? null)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Card list (mobile) */}
          <div className="md:hidden space-y-3">
            {filtered.map((u) => (
              <div
                key={u.id}
                className="rounded-xl bg-white border border-[var(--border-subtle)] shadow-[var(--shadow-sm)] p-4 space-y-3"
              >
                <AccountCell user={u} />
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant={ROLE_BADGE[u.role]}>{ROLE_LABEL[u.role]}</Badge>
                    <Badge variant={STATUS_BADGE[u.status]}>{STATUS_LABEL[u.status]}</Badge>
                  </div>
                  <UserActionsMenu
                    user={u}
                    currentUserId={currentUser?.id ?? ''}
                    currentUserRole={currentUser?.role ?? 'STUDENT'}
                    onChangeRole={(t) => {
                      setRoleTarget(t);
                      setNewRole(t.role);
                    }}
                    onActivate={handleActivate}
                    onDeactivate={(id) =>
                      setConfirmDeactivate(users.find((x) => x.id === id) ?? null)
                    }
                    onDelete={(id) => setConfirmDelete(users.find((x) => x.id === id) ?? null)}
                  />
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Modal: buat akun */}
      <Modal isOpen={showCreate} onClose={() => setShowCreate(false)} title="Buat akun baru">
        <div className="space-y-4">
          <Input
            label="Email"
            type="email"
            value={createForm.email}
            onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
            placeholder="npm@student.unsika.ac.id"
            required
          />
          <RoleSelect
            value={createForm.role}
            onChange={(role) => setCreateForm({ ...createForm, role })}
            allowAdmin={currentUser?.role === 'ROOT_ADMIN'}
          />
          <p className="text-xs text-[var(--text-muted)]">
            User akan menerima email aktivasi dan mengatur password sendiri.
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setShowCreate(false)} disabled={creating}>
              Batal
            </Button>
            <Button onClick={handleCreate} disabled={!createForm.email} isLoading={creating}>
              Buat akun
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modal: ubah role */}
      <Modal isOpen={!!roleTarget} onClose={() => setRoleTarget(null)} title="Ubah role">
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)]">
            Ubah role untuk{' '}
            <span className="font-semibold text-[var(--text-primary)]">
              {roleTarget?.name || roleTarget?.email}
            </span>
            .
          </p>
          <RoleSelect
            value={newRole}
            onChange={setNewRole}
            allowAdmin={currentUser?.role === 'ROOT_ADMIN'}
            label="Role baru"
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setRoleTarget(null)} disabled={changingRole}>
              Batal
            </Button>
            <Button onClick={handleChangeRole} isLoading={changingRole}>
              Simpan
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmModal
        open={!!confirmDeactivate}
        title="Nonaktifkan akun"
        description={`Akun ${confirmDeactivate?.name ?? confirmDeactivate?.email ?? ''} tidak bisa login sampai diaktifkan kembali.`}
        confirmLabel="Nonaktifkan"
        variant="warning"
        loading={deactivating}
        onConfirm={handleDeactivate}
        onCancel={() => setConfirmDeactivate(null)}
      />

      <ConfirmModal
        open={!!confirmDelete}
        title="Hapus akun"
        description={`Akun ${confirmDelete?.name ?? confirmDelete?.email ?? ''} akan dihapus permanen dan tidak dapat dipulihkan.`}
        confirmLabel="Hapus"
        variant="danger"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}

/* ─────────── Sub komponen ─────────── */

function AccountCell({ user }: { user: User }) {
  return (
    <div className="flex items-center gap-3">
      <Avatar name={user.name || user.email} src={user.avatarUrl} size="sm" />
      <div className="min-w-0">
        <div className="flex items-center gap-1.5">
          <p className="text-sm font-medium text-[var(--text-primary)] truncate">
            {user.name || '—'}
          </p>
          {user.role === 'ROOT_ADMIN' && (
            <HiOutlineShieldCheck
              className="w-3.5 h-3.5 text-red-500 flex-shrink-0"
              title="Super Admin"
              aria-hidden
            />
          )}
        </div>
        <p className="text-xs text-[var(--text-muted)] truncate">{user.email}</p>
      </div>
    </div>
  );
}

interface RoleSelectProps {
  value: Role;
  onChange: (role: Role) => void;
  allowAdmin?: boolean;
  label?: string;
}

function RoleSelect({ value, onChange, allowAdmin, label = 'Role' }: RoleSelectProps) {
  return (
    <div>
      <label className="block text-sm font-semibold text-[var(--text-primary)] mb-1.5">
        {label}
      </label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as Role)}
        className="w-full px-3 py-2.5 text-sm rounded-lg border border-[var(--border-default)] focus:ring-2 focus:ring-[var(--primary)]/20 focus:border-[var(--primary)] outline-none cursor-pointer bg-white"
      >
        <option value="STUDENT">Student</option>
        <option value="MENTOR">Mentor</option>
        {allowAdmin && <option value="ADMIN">Admin</option>}
      </select>
    </div>
  );
}

interface UserActionsMenuProps {
  user: User;
  currentUserId: string;
  currentUserRole: Role;
  onChangeRole: (user: User) => void;
  onActivate: (id: string) => void;
  onDeactivate: (id: string) => void;
  onDelete: (id: string) => void;
}

function UserActionsMenu({
  user,
  currentUserId,
  currentUserRole,
  onChangeRole,
  onActivate,
  onDeactivate,
  onDelete,
}: UserActionsMenuProps) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, right: 0 });
  const btnRef = useRef<HTMLButtonElement>(null);

  const isSelf = user.id === currentUserId;
  const isSuperAdmin = currentUserRole === 'ROOT_ADMIN';
  const isTargetRootAdmin = user.role === 'ROOT_ADMIN';
  const isTargetAdmin = user.role === 'ADMIN';

  // Tidak boleh mengelola akun dengan role setara atau lebih tinggi:
  // Super admin bisa mengelola semua kecuali sesama super admin;
  // admin biasa tidak bisa mengubah akun admin/super admin.
  const canManage = isSuperAdmin ? !isTargetRootAdmin : !isTargetRootAdmin && !isTargetAdmin;
  const noActions = !canManage || isSelf;

  const handleToggle = useCallback(() => {
    if (btnRef.current) {
      const rect = btnRef.current.getBoundingClientRect();
      setPos({ top: rect.bottom + 4, right: window.innerWidth - rect.right });
    }
    setOpen((v) => !v);
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    window.addEventListener('scroll', close, { passive: true });
    return () => window.removeEventListener('scroll', close);
  }, [open]);

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={handleToggle}
        className="p-1.5 rounded-lg hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
        aria-label="Aksi akun"
      >
        <HiOutlineEllipsisVertical className="w-4 h-4" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-[9998]" onClick={() => setOpen(false)} />
          <div
            style={{ position: 'fixed', top: pos.top, right: pos.right, zIndex: 9999 }}
            className="w-48 bg-white rounded-xl border border-[var(--border-subtle)] shadow-[var(--shadow-lg)] py-1"
            role="menu"
          >
            {noActions ? (
              <p className="px-3 py-2 text-xs text-[var(--text-muted)] italic">
                Tidak ada aksi tersedia
              </p>
            ) : (
              <>
                {!isTargetRootAdmin && !isSelf && (isSuperAdmin || !isTargetAdmin) && (
                  <ActionItem
                    onClick={() => {
                      setOpen(false);
                      onChangeRole(user);
                    }}
                    icon={<HiOutlinePencilSquare className="w-4 h-4" />}
                  >
                    Ubah role
                  </ActionItem>
                )}
                {user.status !== 'ACTIVE' ? (
                  <ActionItem
                    onClick={() => {
                      setOpen(false);
                      onActivate(user.id);
                    }}
                    icon={<HiOutlineUserPlus className="w-4 h-4" />}
                    tone="success"
                  >
                    Aktifkan
                  </ActionItem>
                ) : (
                  <ActionItem
                    onClick={() => {
                      setOpen(false);
                      onDeactivate(user.id);
                    }}
                    icon={<HiOutlineUserMinus className="w-4 h-4" />}
                    tone="warning"
                  >
                    Nonaktifkan
                  </ActionItem>
                )}
                {user.status !== 'ACTIVE' && (
                  <ActionItem
                    onClick={() => {
                      setOpen(false);
                      onDelete(user.id);
                    }}
                    icon={<HiOutlineTrash className="w-4 h-4" />}
                    tone="danger"
                  >
                    Hapus akun
                  </ActionItem>
                )}
              </>
            )}
          </div>
        </>
      )}
    </>
  );
}

interface ActionItemProps {
  children: React.ReactNode;
  onClick: () => void;
  icon: React.ReactNode;
  tone?: 'default' | 'success' | 'warning' | 'danger';
}

function ActionItem({ children, onClick, icon, tone = 'default' }: ActionItemProps) {
  const toneClass = {
    default:
      'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]',
    success: 'text-emerald-600 hover:bg-emerald-50',
    warning: 'text-amber-600 hover:bg-amber-50',
    danger: 'text-red-600 hover:bg-red-50',
  }[tone];

  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className={cn(
        'w-full text-left flex items-center gap-2 px-3 py-2 text-sm transition-colors cursor-pointer',
        toneClass,
      )}
    >
      {icon}
      {children}
    </button>
  );
}

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  variant: 'warning' | 'danger';
  loading: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

function ConfirmModal({
  open,
  title,
  description,
  confirmLabel,
  variant,
  loading,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  return (
    <Modal isOpen={open} onClose={onCancel} title={title} size="sm">
      <div className="space-y-4">
        <div className="flex items-start gap-3 p-3 rounded-lg bg-amber-50 border border-amber-100">
          <HiOutlineExclamationTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-amber-800">{description}</p>
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="ghost" onClick={onCancel} disabled={loading}>
            Batal
          </Button>
          <Button variant="danger" onClick={onConfirm} isLoading={loading}>
            {variant === 'warning' ? confirmLabel : confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
