'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Cookies from 'js-cookie';
import { apiClient } from '@/lib/api';
import type {
  ActivateResponse,
  ApiResponse,
  GoogleRegisterResponse,
  LoginResponse,
  Role,
  User,
} from '@/types';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  /** Login email + password lokal. */
  login: (email: string, password: string) => Promise<void>;
  /** Aktivasi akun PENDING (set nama + password). */
  activate: (name: string, email: string, password: string) => Promise<void>;
  /** Login lewat Google idToken. */
  loginWithGoogle: (idToken: string) => Promise<void>;
  /**
   * Register lewat Google idToken. Selalu redirect ke /dashboard/settings
   * agar user dapat melengkapi password lokal sebagai cadangan.
   */
  registerWithGoogle: (idToken: string) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const TOKEN_COOKIE = 'himsika_token';
const TOKEN_TTL_DAYS = 7;
const PUBLIC_PATHS = ['/', '/login', '/register', '/contact'];

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  const isAuthenticated = !!user && !!token;

  /** Simpan sesi: state + cookie. */
  const persistSession = useCallback((nextUser: User, nextToken: string) => {
    setUser(nextUser);
    setToken(nextToken);
    Cookies.set(TOKEN_COOKIE, nextToken, { expires: TOKEN_TTL_DAYS, sameSite: 'lax' });
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    setToken(null);
    Cookies.remove(TOKEN_COOKIE);
    router.push('/login');
  }, [router]);

  const refreshUser = useCallback(async () => {
    const savedToken = Cookies.get(TOKEN_COOKIE);
    if (!savedToken) {
      setIsLoading(false);
      return;
    }
    try {
      const res = await apiClient<ApiResponse<User>>('/auth/me', { token: savedToken });
      if (res.success && res.data) {
        setUser(res.data);
        setToken(savedToken);
      } else {
        Cookies.remove(TOKEN_COOKIE);
      }
    } catch {
      Cookies.remove(TOKEN_COOKIE);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await apiClient<ApiResponse<LoginResponse>>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      if (!res.success || !res.data) throw new Error(res.message || 'Login gagal');
      persistSession(res.data.user, res.data.token);
      router.push(getDashboardPath(res.data.user.role));
    },
    [persistSession, router],
  );

  const activate = useCallback(
    async (name: string, email: string, password: string) => {
      const res = await apiClient<ApiResponse<ActivateResponse>>('/auth/activate', {
        method: 'POST',
        body: JSON.stringify({ name, email, password }),
      });
      if (!res.success || !res.data) throw new Error(res.message || 'Aktivasi akun gagal');
      persistSession(res.data.user, res.data.token);
      router.push(getDashboardPath(res.data.user.role));
    },
    [persistSession, router],
  );

  const loginWithGoogle = useCallback(
    async (idToken: string) => {
      const res = await apiClient<ApiResponse<LoginResponse>>('/auth/google/login', {
        method: 'POST',
        body: JSON.stringify({ idToken }),
      });
      if (!res.success || !res.data) throw new Error(res.message || 'Login Google gagal');
      persistSession(res.data.user, res.data.token);
      router.push(getDashboardPath(res.data.user.role));
    },
    [persistSession, router],
  );

  const registerWithGoogle = useCallback(
    async (idToken: string) => {
      const res = await apiClient<ApiResponse<GoogleRegisterResponse>>('/auth/google/register', {
        method: 'POST',
        body: JSON.stringify({ idToken }),
      });
      if (!res.success || !res.data) throw new Error(res.message || 'Pendaftaran Google gagal');
      persistSession(res.data.user, res.data.token);
      router.push(res.data.redirectTo ?? '/dashboard/settings');
    },
    [persistSession, router],
  );

  // Bootstrap sesi saat mount
  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  // Proteksi rute: arahkan ke /login untuk halaman privat, dan jauhkan
  // user yang sudah login dari halaman /login & /register.
  useEffect(() => {
    if (isLoading) return;
    const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
    if (!isAuthenticated && !isPublic) {
      router.push('/login');
    } else if (isAuthenticated && (pathname === '/login' || pathname === '/register') && user) {
      router.push(getDashboardPath(user.role));
    }
  }, [isLoading, isAuthenticated, pathname, router, user]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        isAuthenticated,
        login,
        activate,
        loginWithGoogle,
        registerWithGoogle,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus dipakai di dalam <AuthProvider>');
  return ctx;
}

/** Tujuan dashboard awal sesuai role. */
export function getDashboardPath(role: Role): string {
  if (role === 'ROOT_ADMIN' || role === 'ADMIN') return '/dashboard/admin/accounts';
  if (role === 'MENTOR') return '/dashboard/mentor';
  return '/dashboard/student';
}
