'use client';

import { Suspense, useEffect, useRef, useState, type FormEvent } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { HiOutlineEnvelope, HiOutlineLockClosed, HiOutlineUser } from 'react-icons/hi2';
import toast from 'react-hot-toast';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { useAuth } from '@/lib/auth';
import { isGoogleAuthEnabled } from '@/lib/googleAuth';

type PasswordStrength = 'weak' | 'medium' | 'strong' | null;

interface GoogleIdAPI {
  initialize: (config: {
    client_id: string;
    callback: (response: { credential: string }) => void;
  }) => void;
  renderButton: (parent: HTMLElement, options: GoogleButtonOptions) => void;
}

interface GoogleButtonOptions {
  type?: 'standard' | 'icon';
  theme?: 'outline' | 'filled_blue' | 'filled_black';
  size?: 'large' | 'medium' | 'small';
  text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
  shape?: 'rectangular' | 'pill' | 'circle' | 'square';
  logo_alignment?: 'left' | 'center';
  width?: number;
}

declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleIdAPI } };
  }
}

export default function RegisterPage() {
  return (
    <div className="min-h-screen flex bg-[var(--bg-elevated)]">
      <BrandPanel />
      <div className="flex-1 flex items-center justify-center px-6 py-12">
        <Suspense
          fallback={
            <div className="flex items-center justify-center w-full">
              <div className="animate-spin w-8 h-8 rounded-full border-2 border-[var(--border-default)] border-t-[var(--primary)]" />
            </div>
          }
        >
          <RegisterForm />
        </Suspense>
      </div>
    </div>
  );
}

function RegisterForm() {
  const { activate, registerWithGoogle } = useAuth();
  const searchParams = useSearchParams();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');

  const googleEnabled = isGoogleAuthEnabled();
  const initializedRef = useRef(false);
  const googleBtnRef = useRef<HTMLDivElement>(null);
  const [googleReady, setGoogleReady] = useState(false);

  // Pre-fill email jika redirect dari login (akun PENDING)
  useEffect(() => {
    const emailParam = searchParams.get('email');
    if (emailParam) setEmail(decodeURIComponent(emailParam));

    if (searchParams.get('google') === 'needs-register') {
      toast('Lanjutkan pendaftaran dengan tombol "Daftar dengan Google" di bawah.', {
        icon: 'ℹ️',
      });
    }
  }, [searchParams]);

  // Init Google Identity Services + render tombol resmi Google untuk register.
  // Tombol render() memakai alur popup yang tidak bergantung FedCM/One Tap.
  useEffect(() => {
    if (!googleEnabled || initializedRef.current) return;
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (!clientId) return;

    let cancelled = false;
    const tryInit = () => {
      if (cancelled) return;
      const api = window.google?.accounts?.id;
      const container = googleBtnRef.current;
      if (!api || !container) {
        setTimeout(tryInit, 200);
        return;
      }
      api.initialize({
        client_id: clientId,
        callback: async ({ credential }) => {
          setGoogleLoading(true);
          try {
            await registerWithGoogle(credential);
            toast.success(
              'Akun Google berhasil didaftarkan. Lengkapi password kamu di pengaturan.',
            );
          } catch (err) {
            const message = err instanceof Error ? err.message : 'Pendaftaran Google gagal';
            setError(message);
            toast.error(message);
          } finally {
            setGoogleLoading(false);
          }
        },
      });
      api.renderButton(container, {
        type: 'standard',
        theme: 'outline',
        size: 'large',
        text: 'signup_with',
        shape: 'pill',
        logo_alignment: 'center',
        width: Math.min(container.offsetWidth || 360, 400),
      });
      setGoogleReady(true);
      initializedRef.current = true;
    };
    tryInit();
    return () => {
      cancelled = true;
    };
  }, [googleEnabled, registerWithGoogle]);

  const passwordStrength: PasswordStrength = (() => {
    if (password.length === 0) return null;
    const hasLetter = /[a-zA-Z]/.test(password);
    const hasNumber = /\d/.test(password);
    if (password.length >= 8 && hasLetter && hasNumber) return 'strong';
    if (password.length >= 6) return 'medium';
    return 'weak';
  })();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (passwordStrength !== 'strong') {
      setError('Password minimal 8 karakter dan memuat huruf serta angka.');
      return;
    }
    setIsSubmitting(true);
    try {
      await activate(name, email, password);
      toast.success('Akun berhasil diaktivasi. Selamat datang!');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Aktivasi gagal';
      setError(message);
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-md animate-scale-in">
      <MobileBrand />

      <div className="mb-7">
        <h2 className="text-2xl font-bold text-[var(--text-primary)]">Daftar di LMS HIMSIKA</h2>
        <p className="text-sm text-[var(--text-secondary)] mt-1">
          Daftar dengan email kampus atau akun Google. Untuk email selain kampus, silakan hubungi
          admin.
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-[var(--border-subtle)] shadow-[var(--shadow-md)] p-7 sm:p-8 space-y-5">
        {error && (
          <div
            role="alert"
            className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700 animate-slide-down flex items-start gap-2"
          >
            <span aria-hidden className="text-base leading-none mt-0.5">
              ⚠️
            </span>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <Input
            label="Nama lengkap"
            type="text"
            placeholder="Tulis nama lengkapmu"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            autoComplete="name"
            leftIcon={<HiOutlineUser />}
          />

          <Input
            label="Email kampus"
            type="email"
            placeholder="npm@student.unsika.ac.id"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
            leftIcon={<HiOutlineEnvelope />}
            helperText="Gunakan email kampus @student.unsika.ac.id."
          />

          <div className="space-y-2">
            <Input
              label="Password"
              type="password"
              placeholder="Min. 8 karakter, kombinasi huruf & angka"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="new-password"
              leftIcon={<HiOutlineLockClosed />}
              showPasswordToggle
            />

            {passwordStrength && (
              <div className="space-y-1 pt-0.5">
                <div className="flex gap-1.5">
                  {[0, 1, 2].map((i) => (
                    <div
                      key={i}
                      className={`h-1 flex-1 rounded-full transition-all duration-300 ${
                        passwordStrength === 'strong'
                          ? 'bg-green-500'
                          : passwordStrength === 'medium' && i <= 1
                            ? 'bg-yellow-400'
                            : passwordStrength === 'weak' && i === 0
                              ? 'bg-red-400'
                              : 'bg-[var(--border-subtle)]'
                      }`}
                    />
                  ))}
                </div>
                <p
                  className={`text-xs font-medium ${
                    passwordStrength === 'strong'
                      ? 'text-green-600'
                      : passwordStrength === 'medium'
                        ? 'text-yellow-600'
                        : 'text-red-500'
                  }`}
                >
                  {passwordStrength === 'strong' && '✓ Password kuat'}
                  {passwordStrength === 'medium' && 'Tambahkan huruf dan angka'}
                  {passwordStrength === 'weak' && 'Password masih lemah'}
                </p>
              </div>
            )}
          </div>

          <Button
            type="submit"
            fullWidth
            size="lg"
            isLoading={isSubmitting}
            disabled={isSubmitting || passwordStrength !== 'strong'}
            className="mt-1"
          >
            {isSubmitting ? 'Mengaktifkan…' : 'Aktifkan akun'}
          </Button>
        </form>

        <Divider />

        {googleEnabled ? (
          <div className="relative">
            <div ref={googleBtnRef} className="flex justify-center min-h-[40px]" />
            {!googleReady && (
              <p className="text-xs text-center text-[var(--text-muted)]">Memuat tombol Google…</p>
            )}
            {googleLoading && (
              <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-white/70">
                <div className="animate-spin w-5 h-5 rounded-full border-2 border-[var(--border-default)] border-t-[var(--primary)]" />
              </div>
            )}
          </div>
        ) : (
          <p className="text-[11px] text-[var(--text-muted)] text-center">
            Set <code className="font-mono">NEXT_PUBLIC_GOOGLE_CLIENT_ID</code> untuk mengaktifkan
            daftar Google.
          </p>
        )}

        <p className="text-[11px] text-[var(--text-muted)] text-center">
          Setelah daftar via Google, kamu akan diarahkan ke halaman <strong>Pengaturan</strong>{' '}
          untuk melengkapi password lokal sebagai cadangan.
        </p>
      </div>

      <div className="mt-6 text-center">
        <p className="text-sm text-[var(--text-secondary)]">
          Sudah punya akun?{' '}
          <Link href="/login" className="font-semibold text-[var(--primary)] hover:underline">
            Masuk
          </Link>
        </p>
      </div>
    </div>
  );
}

/* ─────────── Sub komponen ─────────── */

function BrandPanel() {
  return (
    <div className="hidden lg:flex lg:w-[45%] bg-[var(--primary)] flex-col items-center justify-center px-12 relative overflow-hidden">
      <div
        className="absolute top-0 right-0 w-80 h-80 bg-white/10 rounded-full blur-3xl -translate-y-1/3 translate-x-1/3"
        aria-hidden
      />
      <div
        className="absolute bottom-0 left-0 w-64 h-64 bg-white/5 rounded-full blur-2xl translate-y-1/3 -translate-x-1/4"
        aria-hidden
      />
      <div
        className="absolute top-1/2 right-1/4 w-32 h-32 bg-white/8 rounded-full blur-xl"
        aria-hidden
      />

      <div className="relative z-10 text-center text-white">
        <div className="flex justify-center mb-8">
          <Image
            src="/logo.webp"
            alt="Logo LMS HIMSIKA"
            width={120}
            height={120}
            className="object-contain drop-shadow-2xl"
            priority
          />
        </div>
        <h1 className="text-3xl font-bold mb-3 leading-tight">LMS HIMSIKA</h1>
        <p className="text-white/75 text-sm font-medium">Himpunan Mahasiswa Sistem Informasi</p>
        <p className="text-white/55 text-xs mt-1">Universitas Singaperbangsa Karawang</p>
      </div>
    </div>
  );
}

function MobileBrand() {
  return (
    <div className="flex flex-col items-center mb-8 lg:hidden">
      <Image
        src="/logo.webp"
        alt="Logo LMS HIMSIKA"
        width={64}
        height={64}
        className="object-contain mb-3 drop-shadow-md"
        priority
      />
      <p className="text-xl font-bold text-[var(--primary)]">LMS HIMSIKA</p>
    </div>
  );
}

function Divider() {
  return (
    <div className="relative flex items-center gap-3">
      <div className="flex-1 h-px bg-[var(--border-subtle)]" />
      <span className="text-xs text-[var(--text-muted)] shrink-0">atau</span>
      <div className="flex-1 h-px bg-[var(--border-subtle)]" />
    </div>
  );
}
