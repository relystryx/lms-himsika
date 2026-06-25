'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { HiOutlineEnvelope, HiOutlineLockClosed } from 'react-icons/hi2';
import toast from 'react-hot-toast';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import ForgotPasswordModal from '@/components/ui/ForgotPasswordModal';
import { useAuth } from '@/lib/auth';
import { isGoogleAuthEnabled } from '@/lib/googleAuth';

/**
 * Tipis tipe Google Identity Services (GIS) yang dipakai di halaman ini.
 * GIS script di-load otomatis oleh <GoogleOAuthProvider> di layout root.
 */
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

export default function LoginPage() {
  const { login, loginWithGoogle, isLoading: authLoading } = useAuth();
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');
  const [forgotOpen, setForgotOpen] = useState(false);

  const googleEnabled = isGoogleAuthEnabled();
  const initializedRef = useRef(false);
  const googleBtnRef = useRef<HTMLDivElement>(null);
  const [googleReady, setGoogleReady] = useState(false);

  // Inisialisasi Google Identity Services dan render tombol resmi Google.
  // Tombol render() memakai alur popup yang tidak bergantung FedCM/One Tap,
  // sehingga tetap berfungsi meski pengguna memblokir third-party sign-in.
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
        // Script atau container belum siap — coba lagi sebentar
        setTimeout(tryInit, 200);
        return;
      }
      api.initialize({
        client_id: clientId,
        callback: async ({ credential }) => {
          setGoogleLoading(true);
          try {
            await loginWithGoogle(credential);
            toast.success('Login Google berhasil');
          } catch (err) {
            const message = err instanceof Error ? err.message : 'Login Google gagal';
            if (message.toLowerCase().includes('belum terdaftar')) {
              toast.error('Akun Google belum terdaftar. Mengalihkan ke pendaftaran…');
              setTimeout(() => router.push('/register?google=needs-register'), 1200);
            } else {
              setError(message);
              toast.error(message);
            }
          } finally {
            setGoogleLoading(false);
          }
        },
      });
      api.renderButton(container, {
        type: 'standard',
        theme: 'outline',
        size: 'large',
        text: 'signin_with',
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
  }, [googleEnabled, loginWithGoogle, router]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);
    try {
      await login(email, password);
      toast.success('Login berhasil');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Login gagal';
      if (message.toLowerCase().includes('belum diaktivasi')) {
        toast.error('Akun belum diaktivasi. Mengalihkan ke halaman aktivasi…');
        setTimeout(() => router.push(`/register?email=${encodeURIComponent(email)}`), 1200);
        return;
      }
      setError(message);
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-elevated)]">
        <div className="animate-spin w-8 h-8 rounded-full border-2 border-[var(--border-default)] border-t-[var(--primary)]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-[var(--bg-elevated)]">
      <ForgotPasswordModal
        isOpen={forgotOpen}
        onClose={() => setForgotOpen(false)}
        initialEmail={email}
        onSuccess={(resetEmail) => setEmail(resetEmail)}
      />
      <BrandPanel />

      <div className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md animate-scale-in">
          <MobileBrand />

          <div className="mb-7">
            <h2 className="text-2xl font-bold text-[var(--text-primary)]">Masuk ke LMS HIMSIKA</h2>
            <p className="text-sm text-[var(--text-secondary)] mt-1">
              Gunakan akun yang sudah didaftarkan admin atau akun Google kamu.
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
                label="Email"
                type="email"
                placeholder="npm@student.unsika.ac.id"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                leftIcon={<HiOutlineEnvelope />}
              />

              <div className="space-y-1">
                <Input
                  label="Password"
                  type="password"
                  placeholder="Masukkan password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  leftIcon={<HiOutlineLockClosed />}
                  showPasswordToggle
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    className="text-xs text-[var(--primary)] hover:underline cursor-pointer"
                    onClick={() => setForgotOpen(true)}
                  >
                    Lupa password?
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                fullWidth
                size="lg"
                isLoading={isSubmitting}
                disabled={isSubmitting}
                className="mt-1"
              >
                {isSubmitting ? 'Memproses…' : 'Masuk'}
              </Button>
            </form>

            <Divider />

            {googleEnabled ? (
              <div className="relative">
                <div ref={googleBtnRef} className="flex justify-center min-h-[40px]" />
                {!googleReady && (
                  <p className="text-xs text-center text-[var(--text-muted)]">
                    Memuat tombol Google…
                  </p>
                )}
                {googleLoading && (
                  <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-white/70">
                    <div className="animate-spin w-5 h-5 rounded-full border-2 border-[var(--border-default)] border-t-[var(--primary)]" />
                  </div>
                )}
              </div>
            ) : (
              <p className="text-[11px] text-[var(--text-muted)] text-center -mt-2">
                Set <code className="font-mono">NEXT_PUBLIC_GOOGLE_CLIENT_ID</code> di
                <code className="font-mono"> .env.local</code> untuk mengaktifkan login Google.
              </p>
            )}
          </div>

          <div className="mt-6 text-center space-y-2">
            <p className="text-sm text-[var(--text-secondary)]">
              Belum punya akun?{' '}
              <Link
                href="/register"
                className="font-semibold text-[var(--primary)] hover:underline"
              >
                Daftar sekarang
              </Link>
            </p>
            <Link
              href="/"
              className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)] hover:text-[var(--primary)] transition-colors"
            >
              ← Kembali ke beranda
            </Link>
          </div>
        </div>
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
