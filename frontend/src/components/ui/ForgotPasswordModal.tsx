'use client';

import { useState, type FormEvent } from 'react';
import { HiOutlineEnvelope, HiOutlineKey, HiOutlineLockClosed } from 'react-icons/hi2';
import toast from 'react-hot-toast';
import Modal from './Modal';
import Input from './Input';
import Button from './Button';
import { apiClient } from '@/lib/api';
import type { ApiResponse } from '@/types';

type Step = 'email' | 'otp' | 'reset';

interface ForgotPasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Email awal (mis. yang sudah diketik di form login). */
  initialEmail?: string;
  /** Dipanggil setelah reset sukses, membawa email agar form login bisa diisi otomatis. */
  onSuccess?: (email: string) => void;
}

/**
 * Alur Lupa Password tanpa login: minta OTP via email → verifikasi OTP →
 * tetapkan password baru. Setelah sukses, user dapat login dengan password baru.
 */
export default function ForgotPasswordModal({
  isOpen,
  onClose,
  initialEmail = '',
  onSuccess,
}: ForgotPasswordModalProps) {
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState(initialEmail);
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const reset = () => {
    setStep('email');
    setOtpCode('');
    setNewPassword('');
    setConfirmPassword('');
    setError('');
    setLoading(false);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const requestOtp = async () => {
    const res = await apiClient<ApiResponse<unknown>>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email: email.trim() }),
    });
    return res;
  };

  const handleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await requestOtp();
      toast.success('Jika email terdaftar, kode OTP telah dikirim.');
      setStep('otp');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal mengirim OTP';
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const handleOtpSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await apiClient<ApiResponse<unknown>>('/auth/forgot-password/verify', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), otpCode }),
      });
      setStep('reset');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Kode OTP tidak valid';
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setError('');
    setLoading(true);
    try {
      await requestOtp();
      toast.success('Kode OTP baru telah dikirim.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengirim ulang OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleResetSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (newPassword !== confirmPassword) {
      setError('Konfirmasi password tidak cocok.');
      return;
    }
    setLoading(true);
    try {
      await apiClient<ApiResponse<unknown>>('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), otpCode, newPassword }),
      });
      toast.success('Password berhasil diperbarui. Silakan login.');
      onSuccess?.(email.trim());
      handleClose();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal memperbarui password';
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Lupa Password" size="sm">
      {error && (
        <div
          role="alert"
          className="mb-4 px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {step === 'email' && (
        <form onSubmit={handleEmailSubmit} className="space-y-4" noValidate>
          <p className="text-sm text-[var(--text-secondary)]">
            Masukkan email akun Anda. Kami akan mengirim kode OTP untuk mereset password.
          </p>
          <Input
            label="Email"
            type="email"
            placeholder="npm@student.unsika.ac.id"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
            leftIcon={<HiOutlineEnvelope />}
          />
          <Button type="submit" fullWidth size="lg" isLoading={loading} disabled={loading}>
            Kirim Kode OTP
          </Button>
        </form>
      )}

      {step === 'otp' && (
        <form onSubmit={handleOtpSubmit} className="space-y-4" noValidate>
          <p className="text-sm text-[var(--text-secondary)]">
            Masukkan 6 digit kode OTP yang dikirim ke <span className="font-semibold">{email}</span>
            . Kode berlaku 5 menit.
          </p>
          <Input
            label="Kode OTP"
            inputMode="numeric"
            maxLength={6}
            placeholder="000000"
            value={otpCode}
            onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            required
            leftIcon={<HiOutlineKey />}
          />
          <Button
            type="submit"
            fullWidth
            size="lg"
            isLoading={loading}
            disabled={loading || otpCode.length !== 6}
          >
            Verifikasi OTP
          </Button>
          <button
            type="button"
            onClick={handleResend}
            disabled={loading}
            className="w-full text-xs text-[var(--primary)] hover:underline disabled:opacity-50 cursor-pointer"
          >
            Kirim ulang kode
          </button>
        </form>
      )}

      {step === 'reset' && (
        <form onSubmit={handleResetSubmit} className="space-y-4" noValidate>
          <p className="text-sm text-[var(--text-secondary)]">
            Buat password baru untuk akun Anda. Minimal 8 karakter, mengandung huruf dan angka.
          </p>
          <Input
            label="Password Baru"
            type="password"
            placeholder="Masukkan password baru"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
            autoComplete="new-password"
            leftIcon={<HiOutlineLockClosed />}
            showPasswordToggle
          />
          <Input
            label="Konfirmasi Password"
            type="password"
            placeholder="Ulangi password baru"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            autoComplete="new-password"
            leftIcon={<HiOutlineLockClosed />}
            showPasswordToggle
          />
          <Button type="submit" fullWidth size="lg" isLoading={loading} disabled={loading}>
            Simpan Password Baru
          </Button>
        </form>
      )}
    </Modal>
  );
}
