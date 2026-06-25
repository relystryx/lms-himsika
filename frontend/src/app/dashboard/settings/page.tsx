'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import Image from 'next/image';
import { FaGithub, FaLinkedin } from 'react-icons/fa';
import {
  HiOutlineAcademicCap,
  HiOutlineChatBubbleLeftRight,
  HiOutlineCheckCircle,
  HiOutlineClock,
  HiOutlineEnvelope,
  HiOutlineGlobeAlt,
  HiOutlineLockClosed,
  HiOutlinePaperClip,
  HiOutlineShieldCheck,
  HiOutlineUser,
  HiOutlineXCircle,
} from 'react-icons/hi2';
import toast from 'react-hot-toast';
import Avatar from '@/components/ui/Avatar';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import { apiClient, apiUpload } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { ApiResponse, MentorApplication } from '@/types';

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const MAX_CV_BYTES = 5 * 1024 * 1024;

export default function SettingsPage() {
  const { user, token, refreshUser } = useAuth();

  // Profil
  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Avatar
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

  // Password
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [verifyPassword, setVerifyPassword] = useState('');
  const [isChangingPwd, setIsChangingPwd] = useState(false);
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [isSubmittingOtp, setIsSubmittingOtp] = useState(false);

  // Mentor application (student only)
  const [mentorApplications, setMentorApplications] = useState<MentorApplication[]>([]);
  const [showMentorForm, setShowMentorForm] = useState(false);
  const [mentorForm, setMentorForm] = useState({ reason: '', expertise: '', portfolioLink: '' });
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [submittingMentor, setSubmittingMentor] = useState(false);
  const cvInputRef = useRef<HTMLInputElement>(null);

  // Prefill profil ketika user load
  useEffect(() => {
    if (!user) return;
    setName(user.name ?? '');
    setBio(user.bio ?? '');
    setLinkedinUrl(user.linkedinUrl ?? '');
    setGithubUrl(user.githubUrl ?? '');
    setPortfolioUrl(user.portfolioUrl ?? '');
  }, [user]);

  const fetchMentorApps = useCallback(async () => {
    if (!token || user?.role !== 'STUDENT') return;
    try {
      const res = await apiClient<ApiResponse<MentorApplication[]>>(
        '/users/my-mentor-applications',
        { token },
      );
      setMentorApplications(res.data ?? []);
    } catch {
      /* silent */
    }
  }, [token, user?.role]);

  useEffect(() => {
    fetchMentorApps();
  }, [fetchMentorApps]);

  // Segarkan profil saat masuk halaman agar flag hasPassword (penentu alur
  // "tetapkan" vs "ubah" password) selalu mutakhir, termasuk tepat setelah
  // registrasi Google yang langsung diarahkan ke sini.
  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  // Akun tanpa password lokal (mis. hasil registrasi Google) perlu "menetapkan"
  // password tanpa diminta password lama.
  const needsSetPassword = user?.hasPassword === false;

  // Pakai useEffect untuk cleanup preview URL
  useEffect(() => {
    if (!avatarFile) {
      setAvatarPreview(null);
      return;
    }
    const url = URL.createObjectURL(avatarFile);
    setAvatarPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [avatarFile]);

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_AVATAR_BYTES) {
      toast.error('Ukuran foto maksimal 2 MB.');
      return;
    }
    setAvatarFile(file);
    setShowAvatarModal(true);
  };

  const uploadAvatar = async () => {
    if (!avatarFile || !token || !user?.id) return;
    setIsUploadingAvatar(true);
    try {
      const fd = new FormData();
      fd.append('avatar', avatarFile);
      await apiUpload(`/users/${user.id}/avatar`, fd, token, 'PATCH');
      toast.success('Foto profil diperbarui.');
      setShowAvatarModal(false);
      setAvatarFile(null);
      await refreshUser();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengunggah foto.');
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !user?.id) {
      toast.error('Nama lengkap wajib diisi.');
      return;
    }
    setIsSavingProfile(true);
    try {
      await apiClient<ApiResponse>(`/users/${user.id}`, {
        method: 'PATCH',
        token: token ?? undefined,
        body: JSON.stringify({ name, bio, linkedinUrl, githubUrl, portfolioUrl }),
      });
      toast.success('Profil berhasil disimpan.');
      await refreshUser();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menyimpan profil.');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleRequestOtp = async (e: FormEvent) => {
    e.preventDefault();
    if ((!needsSetPassword && !currentPassword) || !newPassword || !verifyPassword) {
      toast.error('Lengkapi seluruh isian password.');
      return;
    }
    if (newPassword !== verifyPassword) {
      toast.error('Konfirmasi password tidak cocok.');
      return;
    }
    if (newPassword.length < 8) {
      toast.error('Password baru minimal 8 karakter.');
      return;
    }
    setIsChangingPwd(true);
    try {
      await apiClient('/auth/request-otp', {
        method: 'POST',
        token: token ?? undefined,
        body: JSON.stringify({ type: 'PASSWORD_CHANGE' }),
      });
      setShowOtpModal(true);
      toast.success('Kode OTP dikirim ke emailmu. Periksa kotak masuk.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengirim OTP.');
    } finally {
      setIsChangingPwd(false);
    }
  };

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    if (otpCode.length !== 6) {
      toast.error('Kode OTP harus 6 digit.');
      return;
    }
    setIsSubmittingOtp(true);
    try {
      if (needsSetPassword) {
        await apiClient('/auth/set-password', {
          method: 'POST',
          token: token ?? undefined,
          body: JSON.stringify({ newPassword, otpCode }),
        });
      } else {
        await apiClient('/auth/change-password', {
          method: 'POST',
          token: token ?? undefined,
          body: JSON.stringify({ oldPassword: currentPassword, newPassword, otpCode }),
        });
      }
      toast.success(
        needsSetPassword ? 'Password berhasil ditetapkan.' : 'Password berhasil diubah.',
      );
      setShowOtpModal(false);
      setCurrentPassword('');
      setNewPassword('');
      setVerifyPassword('');
      setOtpCode('');
      // Sinkronkan flag hasPassword agar form beralih ke mode "ubah password".
      refreshUser();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Kode OTP salah atau kedaluwarsa.');
    } finally {
      setIsSubmittingOtp(false);
    }
  };

  const handleSubmitMentor = async (e: FormEvent) => {
    e.preventDefault();
    if (!mentorForm.reason.trim() || !mentorForm.expertise.trim()) {
      toast.error('Bidang keahlian dan alasan pengajuan wajib diisi.');
      return;
    }
    if (!cvFile) {
      toast.error('CV (PDF) wajib diunggah.');
      return;
    }
    if (!token) return;
    setSubmittingMentor(true);
    try {
      const fd = new FormData();
      fd.append('reason', mentorForm.reason);
      fd.append('expertise', mentorForm.expertise);
      if (mentorForm.portfolioLink) fd.append('portfolioLink', mentorForm.portfolioLink);
      fd.append('cv', cvFile);
      await apiUpload<ApiResponse>('/users/request-mentor', fd, token);
      toast.success('Pengajuan mentor terkirim.');
      setShowMentorForm(false);
      setMentorForm({ reason: '', expertise: '', portfolioLink: '' });
      setCvFile(null);
      fetchMentorApps();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengirim pengajuan.');
    } finally {
      setSubmittingMentor(false);
    }
  };

  const latestApp = mentorApplications[0] ?? null;
  const showMentorSection = user?.role === 'STUDENT';

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">Pengaturan akun</h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1">
          Kelola profil, keamanan akun, dan pengajuan mentor di sini.
        </p>
      </div>

      {user?.role === 'ROOT_ADMIN' && (
        <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-xl">
          <HiOutlineShieldCheck className="w-6 h-6 text-red-600 flex-shrink-0" aria-hidden />
          <div>
            <p className="text-sm font-semibold text-red-700">Super Admin</p>
            <p className="text-xs text-red-600 mt-0.5">
              Akun ini memiliki otoritas tertinggi di sistem LMS HIMSIKA.
            </p>
          </div>
        </div>
      )}

      {needsSetPassword && (
        <div className="flex items-start gap-3 p-4 bg-blue-50 border border-blue-200 rounded-xl">
          <HiOutlineShieldCheck className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-blue-700">Akun Google</p>
            <p className="text-xs text-blue-600 mt-0.5">
              Login via Google aktif. Tetapkan password lokal di bawah agar bisa login juga dengan
              email & password.
            </p>
          </div>
        </div>
      )}

      {/* Profil */}
      <form onSubmit={handleSaveProfile}>
        <div className="rounded-xl bg-white border border-[var(--border-subtle)] shadow-[var(--shadow-sm)] overflow-hidden">
          <SectionHeader title="Profil" />
          <div className="p-6 space-y-4">
            <div className="space-y-1.5">
              <label className="block text-sm font-semibold text-[var(--text-primary)]">
                Email
              </label>
              <div className="flex items-center gap-3 px-4 py-2.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-sm text-[var(--text-muted)]">
                <HiOutlineEnvelope className="w-4 h-4" aria-hidden />
                {user?.email}
                <span className="ml-auto text-[10px] bg-[var(--bg-base)] text-[var(--text-muted)] px-2 py-0.5 rounded-full">
                  Tidak bisa diubah
                </span>
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <label className="block text-sm font-semibold text-[var(--text-primary)]">
                Foto profil
              </label>
              <div className="flex items-center gap-5 p-4 rounded-xl border border-[var(--border-subtle)] bg-white shadow-sm">
                <Avatar
                  name={user?.name || '?'}
                  src={user?.avatarUrl}
                  className="w-20 h-20 text-2xl border-2 border-[var(--primary-light)]"
                />
                <div className="flex-1">
                  <p className="text-sm font-bold text-[var(--text-primary)] mb-1">Ubah foto</p>
                  <p className="text-[10px] text-[var(--text-muted)] mb-3 leading-relaxed">
                    Format JPG, PNG, atau WebP. Maks 2 MB. Rekomendasi rasio 1:1.
                  </p>
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    className="px-3 py-1.5 text-xs font-bold bg-[var(--primary-light)] text-[var(--primary)] rounded-lg hover:bg-[var(--primary-muted)] transition-all uppercase tracking-wider cursor-pointer"
                  >
                    Pilih file
                  </button>
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleAvatarChange}
                  />
                </div>
              </div>
            </div>

            <Input
              label="Nama lengkap"
              placeholder="Tulis nama lengkapmu"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              leftIcon={<HiOutlineUser />}
            />

            <div className="space-y-1.5">
              <label
                htmlFor="settings-bio"
                className="block text-sm font-semibold text-[var(--text-primary)]"
              >
                Bio
              </label>
              <textarea
                id="settings-bio"
                placeholder="Ceritakan singkat tentang dirimu…"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                rows={3}
                className="w-full px-4 py-2.5 rounded-lg text-sm bg-white text-[var(--text-primary)] placeholder-[var(--text-muted)] border border-[var(--border-default)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 focus:border-[var(--primary)] transition-all resize-none"
              />
            </div>

            <div className="pt-2 border-t border-[var(--border-subtle)]">
              <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-3">
                Tautan sosial
              </p>
              <div className="space-y-3">
                <Input
                  label="LinkedIn"
                  type="url"
                  placeholder="https://linkedin.com/in/username"
                  value={linkedinUrl}
                  onChange={(e) => setLinkedinUrl(e.target.value)}
                  leftIcon={<FaLinkedin />}
                />
                <Input
                  label="GitHub"
                  type="url"
                  placeholder="https://github.com/username"
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  leftIcon={<FaGithub />}
                />
                <Input
                  label="Portfolio"
                  type="url"
                  placeholder="https://portofolio-kamu.com"
                  value={portfolioUrl}
                  onChange={(e) => setPortfolioUrl(e.target.value)}
                  leftIcon={<HiOutlineGlobeAlt />}
                />
              </div>
            </div>
          </div>
          <div className="px-6 py-4 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)]/30 flex justify-end">
            <Button type="submit" isLoading={isSavingProfile}>
              Simpan profil
            </Button>
          </div>
        </div>
      </form>

      {/* Password */}
      <form onSubmit={handleRequestOtp}>
        <div className="rounded-xl bg-white border border-[var(--border-subtle)] shadow-[var(--shadow-sm)] overflow-hidden">
          <SectionHeader title={needsSetPassword ? 'Tetapkan password' : 'Ubah password'} />
          <div className="p-6 space-y-4">
            {needsSetPassword ? (
              <p className="text-sm text-[var(--text-secondary)]">
                Akun ini belum memiliki password lokal. Tetapkan password agar dapat login juga
                dengan email & password (verifikasi lewat kode OTP ke email Anda).
              </p>
            ) : (
              <Input
                label="Password lama"
                type="password"
                placeholder="Masukkan password lama"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                leftIcon={<HiOutlineLockClosed />}
                showPasswordToggle
                required
              />
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Password baru"
                type="password"
                placeholder="Min. 8 karakter"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                leftIcon={<HiOutlineLockClosed />}
                showPasswordToggle
                required
              />
              <Input
                label="Verifikasi password baru"
                type="password"
                placeholder="Ulangi password baru"
                value={verifyPassword}
                onChange={(e) => setVerifyPassword(e.target.value)}
                leftIcon={<HiOutlineLockClosed />}
                showPasswordToggle
                required
              />
            </div>
          </div>
          <div className="px-6 py-4 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)]/30 flex justify-end">
            <Button type="submit" isLoading={isChangingPwd}>
              Lanjutkan
            </Button>
          </div>
        </div>
      </form>

      {/* Mentor application */}
      {showMentorSection && (
        <MentorApplicationSection
          latestApp={latestApp}
          showForm={showMentorForm}
          onToggleForm={(open) => setShowMentorForm(open)}
          mentorForm={mentorForm}
          setMentorForm={setMentorForm}
          cvFile={cvFile}
          setCvFile={setCvFile}
          cvInputRef={cvInputRef}
          submitting={submittingMentor}
          onSubmit={handleSubmitMentor}
        />
      )}

      {/* Avatar preview modal */}
      <Modal
        isOpen={showAvatarModal}
        onClose={() => {
          setShowAvatarModal(false);
          setAvatarFile(null);
        }}
        title="Preview foto profil"
        size="sm"
      >
        <div className="space-y-6">
          <div className="flex justify-center">
            {avatarPreview && (
              <div className="w-48 h-48 rounded-full overflow-hidden border-4 border-[var(--primary-light)] shadow-xl">
                <Image
                  src={avatarPreview}
                  alt="Preview avatar"
                  width={192}
                  height={192}
                  className="w-full h-full object-cover"
                  unoptimized
                />
              </div>
            )}
          </div>
          <p className="text-xs text-slate-500 text-center leading-relaxed">
            Pastikan foto wajah terlihat jelas, lalu klik Simpan untuk memperbarui foto profil.
          </p>
          <div className="flex gap-3">
            <Button className="flex-1" onClick={uploadAvatar} isLoading={isUploadingAvatar}>
              Simpan foto
            </Button>
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => {
                setShowAvatarModal(false);
                setAvatarFile(null);
              }}
              disabled={isUploadingAvatar}
            >
              Batal
            </Button>
          </div>
        </div>
      </Modal>

      {/* OTP modal */}
      <Modal
        isOpen={showOtpModal}
        onClose={() => setShowOtpModal(false)}
        title="Verifikasi OTP"
        size="sm"
      >
        <form onSubmit={handleVerifyOtp} className="space-y-6">
          <div className="text-center">
            <div className="w-16 h-16 bg-[var(--primary-light)] text-[var(--primary)] rounded-full flex items-center justify-center mx-auto mb-4">
              <HiOutlineChatBubbleLeftRight className="w-8 h-8" aria-hidden />
            </div>
            <p className="text-sm font-bold text-slate-800 mb-1">Masukkan kode OTP</p>
            <p className="text-xs text-slate-500">Kode 6 digit telah dikirim ke email kamu.</p>
          </div>
          <Input
            placeholder="000000"
            value={otpCode}
            onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            className="text-center text-2xl tracking-[0.5em] font-black"
            required
          />
          <div className="flex gap-3">
            <Button className="flex-1" type="submit" isLoading={isSubmittingOtp}>
              Verifikasi
            </Button>
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={() => setShowOtpModal(false)}
              disabled={isSubmittingOtp}
            >
              Batal
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

/* ─────────── Sub komponen ─────────── */

function SectionHeader({ title }: { title: string }) {
  return (
    <div className="px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50">
      <h2 className="text-base font-semibold text-[var(--text-primary)]">{title}</h2>
    </div>
  );
}

interface MentorApplicationSectionProps {
  latestApp: MentorApplication | null;
  showForm: boolean;
  onToggleForm: (open: boolean) => void;
  mentorForm: { reason: string; expertise: string; portfolioLink: string };
  setMentorForm: (form: { reason: string; expertise: string; portfolioLink: string }) => void;
  cvFile: File | null;
  setCvFile: (f: File | null) => void;
  cvInputRef: React.RefObject<HTMLInputElement | null>;
  submitting: boolean;
  onSubmit: (e: FormEvent) => void;
}

function MentorApplicationSection({
  latestApp,
  showForm,
  onToggleForm,
  mentorForm,
  setMentorForm,
  cvFile,
  setCvFile,
  cvInputRef,
  submitting,
  onSubmit,
}: MentorApplicationSectionProps) {
  const statusBadge =
    latestApp?.status === 'APPROVED' ? (
      <Badge variant="success">
        <span className="inline-flex items-center gap-1">
          <HiOutlineCheckCircle className="w-3 h-3" /> Disetujui
        </span>
      </Badge>
    ) : latestApp?.status === 'REJECTED' ? (
      <Badge variant="error">
        <span className="inline-flex items-center gap-1">
          <HiOutlineXCircle className="w-3 h-3" /> Ditolak
        </span>
      </Badge>
    ) : latestApp?.status === 'PENDING' ? (
      <Badge variant="warning">
        <span className="inline-flex items-center gap-1">
          <HiOutlineClock className="w-3 h-3" /> Menunggu review
        </span>
      </Badge>
    ) : null;

  return (
    <div className="rounded-xl bg-white border border-[var(--border-subtle)] shadow-[var(--shadow-sm)] overflow-hidden">
      <div className="px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">Pengajuan mentor</h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Ajukan diri untuk menjadi mentor di LMS HIMSIKA.
          </p>
        </div>
        {statusBadge}
      </div>

      <div className="p-6 space-y-4">
        {latestApp?.status === 'PENDING' && (
          <div className="flex items-start gap-3 p-4 bg-amber-50 rounded-xl border border-amber-100">
            <HiOutlineClock className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-amber-700">Pengajuan sedang ditinjau</p>
              <p className="text-xs text-amber-600 mt-0.5">
                Admin akan memproses pengajuanmu. Notifikasi akan dikirim ketika sudah ada
                keputusan.
              </p>
            </div>
          </div>
        )}

        {latestApp?.status === 'REJECTED' && !showForm && (
          <div className="space-y-4">
            <div className="p-4 bg-red-50 rounded-xl border border-red-100">
              <p className="text-sm font-semibold text-red-700 flex items-center gap-2">
                <HiOutlineXCircle className="w-5 h-5" /> Pengajuan sebelumnya ditolak
              </p>
              {latestApp.adminNote && (
                <p className="text-xs text-red-600 mt-2">Catatan admin: {latestApp.adminNote}</p>
              )}
            </div>
            <Button onClick={() => onToggleForm(true)}>
              <HiOutlineAcademicCap className="w-4 h-4" /> Ajukan ulang
            </Button>
          </div>
        )}

        {!latestApp && !showForm && (
          <div className="text-center py-4">
            <HiOutlineAcademicCap
              className="w-10 h-10 text-[var(--text-muted)] mx-auto mb-3 opacity-40"
              aria-hidden
            />
            <p className="text-sm text-[var(--text-secondary)] mb-4">
              Belum ada pengajuan. Ajukan sekarang dan jadilah mentor.
            </p>
            <Button onClick={() => onToggleForm(true)}>
              <HiOutlineAcademicCap className="w-4 h-4" /> Ajukan jadi mentor
            </Button>
          </div>
        )}

        {showForm && latestApp?.status !== 'PENDING' && (
          <form onSubmit={onSubmit} className="space-y-4">
            <Input
              id="mentor-expertise"
              label={
                <>
                  Bidang keahlian <span className="text-red-500">*</span>
                </>
              }
              required
              placeholder="Contoh: Web Development, UI/UX Design"
              value={mentorForm.expertise}
              onChange={(e) => setMentorForm({ ...mentorForm, expertise: e.target.value })}
            />

            <div>
              <label
                htmlFor="mentor-reason"
                className="block text-sm font-semibold text-[var(--text-primary)] mb-1.5"
              >
                Alasan pengajuan <span className="text-red-500">*</span>
              </label>
              <textarea
                id="mentor-reason"
                value={mentorForm.reason}
                onChange={(e) => setMentorForm({ ...mentorForm, reason: e.target.value })}
                rows={4}
                placeholder="Tuliskan motivasi dan pengalamanmu menjadi mentor…"
                className="w-full px-4 py-2.5 text-sm rounded-lg border border-[var(--border-default)] focus:ring-2 focus:ring-[var(--primary)]/20 focus:border-[var(--primary)] outline-none resize-none"
                required
              />
            </div>

            <Input
              label="Portfolio / tautan"
              type="url"
              placeholder="https://github.com/username"
              value={mentorForm.portfolioLink}
              onChange={(e) => setMentorForm({ ...mentorForm, portfolioLink: e.target.value })}
              leftIcon={<HiOutlineGlobeAlt />}
            />

            <div>
              <label className="block text-sm font-semibold text-[var(--text-primary)] mb-1.5">
                Curriculum Vitae <span className="text-red-500">*</span>
                <span className="ml-1 text-xs font-normal text-[var(--text-muted)]">
                  (PDF, maks 5 MB)
                </span>
              </label>
              <button
                type="button"
                onClick={() => cvInputRef.current?.click()}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-lg border border-dashed border-[var(--border-default)] bg-[var(--bg-elevated)] hover:border-[var(--primary)] hover:bg-[var(--primary)]/5 cursor-pointer transition-all text-left"
              >
                <HiOutlinePaperClip className="w-5 h-5 text-[var(--text-muted)]" aria-hidden />
                <span
                  className={
                    cvFile
                      ? 'text-sm text-[var(--text-primary)] font-medium'
                      : 'text-sm text-[var(--text-muted)]'
                  }
                >
                  {cvFile ? cvFile.name : 'Klik untuk unggah CV (PDF)'}
                </span>
                {cvFile && (
                  <span className="ml-auto text-xs text-[var(--text-muted)]">
                    {(cvFile.size / 1024 / 1024).toFixed(2)} MB
                  </span>
                )}
              </button>
              <input
                ref={cvInputRef}
                type="file"
                accept="application/pdf"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  if (file && file.size > MAX_CV_BYTES) {
                    toast.error('Ukuran file maksimal 5 MB.');
                    return;
                  }
                  setCvFile(file);
                }}
              />
            </div>

            <div className="flex gap-2 pt-2">
              <Button type="submit" isLoading={submitting}>
                Kirim pengajuan
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  onToggleForm(false);
                  setCvFile(null);
                }}
              >
                Batal
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
