'use client';

import { useEffect, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { getDashboardPath, useAuth } from '@/lib/auth';
import { PageLoader } from '@/components/ui/Spinner';
import type { Role } from '@/types';

/**
 * Proteksi rute berbasis role.
 *
 * Dipasang melalui layout pada tiap segmen /dashboard yang punya kewenangan
 * tertentu. Pengguna dengan role di luar `allow` tidak akan pernah melihat
 * konten halaman: ia langsung diarahkan kembali ke dashboard sesuai rolenya
 * dan `children` tidak dirender. Otentikasi (sesi kosong) tetap ditangani
 * oleh AuthProvider.
 */
export default function RoleGuard({ allow, children }: { allow: Role[]; children: ReactNode }) {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  const isAllowed = !!user && allow.includes(user.role);

  useEffect(() => {
    if (isLoading || !user) return; // sesi belum siap / ditangani AuthProvider
    if (!isAllowed) router.replace(getDashboardPath(user.role));
  }, [isLoading, user, isAllowed, router]);

  // Jangan render konten yang bukan haknya — tampilkan loader sambil redirect.
  if (isLoading || !user || !isAllowed) return <PageLoader />;
  return <>{children}</>;
}
