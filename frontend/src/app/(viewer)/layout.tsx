'use client';

import { useEffect, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';

/**
 * Layout polos untuk viewer lesson — sengaja tanpa TopNavbar / DashboardLayout
 * supaya tampilan belajar lebih fokus dan full-screen.
 */
export default function ViewerLayout({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !user) router.replace('/login');
  }, [user, isLoading, router]);

  if (isLoading || !user) return null;
  return <>{children}</>;
}
