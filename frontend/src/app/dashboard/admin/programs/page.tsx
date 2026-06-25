'use client';

import { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import {
  HiOutlinePencilSquare,
  HiOutlinePlus,
  HiOutlineSquares2X2,
  HiOutlineTrash,
} from 'react-icons/hi2';
import toast from 'react-hot-toast';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import EmptyState from '@/components/ui/EmptyState';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import { PageLoader } from '@/components/ui/Spinner';
import { apiClient, apiUpload } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { getImageUrl } from '@/lib/utils';
import type { ApiResponse, Program } from '@/types';

type ProgramCategory = 'Program Edukasi' | 'Program IT Eksternal' | 'Perlombaan IT';

const CATEGORIES: ProgramCategory[] = ['Program Edukasi', 'Program IT Eksternal', 'Perlombaan IT'];

interface ProgramForm {
  title: string;
  description: string;
  link: string;
  category: ProgramCategory;
}

const EMPTY_FORM: ProgramForm = {
  title: '',
  description: '',
  link: '',
  category: 'Program Edukasi',
};

export default function AdminProgramsPage() {
  const { token } = useAuth();
  const [programs, setPrograms] = useState<Program[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Program | null>(null);
  const [form, setForm] = useState<ProgramForm>(EMPTY_FORM);
  const [thumbnail, setThumbnail] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<Program | null>(null);

  const fetchPrograms = useCallback(async () => {
    if (!token) return;
    try {
      const res = await apiClient<ApiResponse<Program[]>>('/programs?status=ALL', { token });
      setPrograms(res.data ?? []);
    } catch {
      toast.error('Gagal memuat data program.');
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchPrograms();
  }, [fetchPrograms]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setThumbnail(null);
    setShowModal(true);
  };

  const openEdit = (program: Program) => {
    setEditing(program);
    setForm({
      title: program.title,
      description: program.description ?? '',
      link: program.link ?? '',
      category: (program.category as ProgramCategory) ?? 'Program Edukasi',
    });
    setThumbnail(null);
    setShowModal(true);
  };

  const handleSubmit = async () => {
    if (!token) return;
    if (!form.title.trim() || !form.description.trim() || !form.link.trim()) {
      toast.error('Judul, deskripsi, dan link wajib diisi.');
      return;
    }
    if (!editing && !thumbnail) {
      toast.error('Thumbnail wajib diunggah untuk program baru.');
      return;
    }

    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('title', form.title);
      fd.append('description', form.description);
      fd.append('link', form.link);
      fd.append('category', form.category);
      if (thumbnail) fd.append('programImage', thumbnail);

      if (editing) {
        await apiUpload(`/programs/${editing.id}`, fd, token, 'PUT');
        toast.success('Program diperbarui.');
      } else {
        await apiUpload('/programs', fd, token);
        toast.success('Program berhasil dibuat.');
      }
      setShowModal(false);
      fetchPrograms();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menyimpan program.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete || !token) return;
    try {
      await apiClient(`/programs/${confirmDelete.id}`, { method: 'DELETE', token });
      setPrograms((prev) => prev.filter((p) => p.id !== confirmDelete.id));
      toast.success('Program dihapus.');
      setConfirmDelete(null);
    } catch {
      toast.error('Gagal menghapus program.');
    }
  };

  const toggleStatus = async (program: Program) => {
    if (!token) return;
    const newStatus = program.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await apiClient(`/programs/${program.id}`, {
        method: 'PUT',
        token,
        body: JSON.stringify({ status: newStatus }),
      });
      setPrograms((prev) =>
        prev.map((p) => (p.id === program.id ? { ...p, status: newStatus } : p)),
      );
      toast.success(newStatus === 'ACTIVE' ? 'Program diaktifkan.' : 'Program dinonaktifkan.');
    } catch {
      toast.error('Gagal mengubah status program.');
    }
  };

  if (isLoading) return <PageLoader />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 animate-slide-up">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Program</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            {programs.length} program terdaftar.
          </p>
        </div>
        <Button onClick={openCreate}>
          <HiOutlinePlus className="w-4 h-4" /> Tambah program
        </Button>
      </div>

      {programs.length === 0 ? (
        <EmptyState
          icon={<HiOutlineSquares2X2 className="w-8 h-8" />}
          title="Belum ada program"
          description="Tambahkan program baru untuk ditampilkan di landing page dan dashboard student."
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {programs.map((program) => (
            <ProgramCard
              key={program.id}
              program={program}
              onEdit={() => openEdit(program)}
              onToggle={() => toggleStatus(program)}
              onDelete={() => setConfirmDelete(program)}
            />
          ))}
        </div>
      )}

      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={editing ? 'Edit program' : 'Tambah program'}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-[var(--text-primary)] mb-1.5">
              Kategori
            </label>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value as ProgramCategory })}
              className="w-full px-3 py-2.5 text-sm rounded-lg border border-[var(--border-default)] focus:ring-2 focus:ring-[var(--primary)]/20 focus:border-[var(--primary)] outline-none bg-white"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <Input
            label="Judul program"
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Contoh: Study Club Web Development"
          />

          <div>
            <label className="block text-sm font-semibold text-[var(--text-primary)] mb-1.5">
              Deskripsi
            </label>
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={3}
              placeholder="Jelaskan secara singkat tentang program ini…"
              className="w-full px-3 py-2.5 text-sm rounded-lg border border-[var(--border-default)] focus:ring-2 focus:ring-[var(--primary)]/20 focus:border-[var(--primary)] outline-none resize-none"
            />
          </div>

          <Input
            label="Link tujuan"
            required
            type="url"
            value={form.link}
            onChange={(e) => setForm({ ...form, link: e.target.value })}
            placeholder="https://contoh.com/info-program"
          />

          <div>
            <label className="block text-sm font-semibold text-[var(--text-primary)] mb-1.5">
              Thumbnail (rasio 16:9)
            </label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setThumbnail(e.target.files?.[0] ?? null)}
              className="w-full text-sm file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-[var(--primary-light)] file:text-[var(--primary)] hover:file:bg-[var(--primary-muted)] cursor-pointer"
            />
            {editing && !thumbnail && (
              <p className="text-xs text-[var(--text-muted)] mt-1">
                Kosongkan jika tidak ingin mengganti thumbnail.
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setShowModal(false)} disabled={saving}>
              Batal
            </Button>
            <Button onClick={handleSubmit} isLoading={saving}>
              {editing ? 'Perbarui' : 'Simpan'}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        title="Hapus program"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)]">
            Program <span className="font-semibold">{confirmDelete?.title}</span> akan dihapus
            permanen.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setConfirmDelete(null)}>
              Batal
            </Button>
            <Button variant="danger" onClick={handleDelete}>
              Hapus
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

interface ProgramCardProps {
  program: Program;
  onEdit: () => void;
  onToggle: () => void;
  onDelete: () => void;
}

function ProgramCard({ program, onEdit, onToggle, onDelete }: ProgramCardProps) {
  const thumbnailUrl = getImageUrl(program.thumbnail);

  return (
    <div className="bg-white rounded-xl border border-[var(--border-subtle)] shadow-[var(--shadow-sm)] overflow-hidden group hover:shadow-[var(--shadow-md)] transition-shadow flex flex-col">
      <div className="aspect-video relative bg-slate-50 flex items-center justify-center overflow-hidden border-b border-slate-100">
        {thumbnailUrl ? (
          <Image
            src={thumbnailUrl}
            alt={program.title}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <HiOutlineSquares2X2 className="w-16 h-16 text-[var(--primary)] opacity-20" aria-hidden />
        )}
        <div className="absolute top-3 left-3">
          <span className="px-2 py-1 rounded-lg bg-white/90 backdrop-blur-sm shadow-sm text-[10px] font-bold text-[var(--primary)] uppercase tracking-wider">
            {program.category}
          </span>
        </div>
      </div>

      <div className="p-5 flex-1 flex flex-col">
        <div className="flex items-start justify-between gap-3 mb-2">
          <h3 className="text-base font-bold text-[var(--text-primary)] group-hover:text-[var(--primary)] transition-colors line-clamp-1">
            {program.title}
          </h3>
          <Badge variant={program.status === 'ACTIVE' ? 'success' : 'default'}>
            {program.status === 'ACTIVE' ? 'Aktif' : 'Nonaktif'}
          </Badge>
        </div>
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed line-clamp-2 flex-1">
          {program.description || 'Tidak ada deskripsi.'}
        </p>

        <div className="flex gap-2 mt-6">
          <Button size="sm" variant="secondary" onClick={onEdit} className="flex-1">
            <HiOutlinePencilSquare className="w-4 h-4" /> Edit
          </Button>
          <Button size="sm" variant="secondary" onClick={onToggle} className="flex-1">
            {program.status === 'ACTIVE' ? 'Nonaktifkan' : 'Aktifkan'}
          </Button>
          <Button size="sm" variant="danger" onClick={onDelete} aria-label="Hapus program">
            <HiOutlineTrash className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
