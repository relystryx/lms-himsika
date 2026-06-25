'use client';

import type { ReactNode } from 'react';
import { useAuth } from '@/lib/auth';
import TopNavbar from './TopNavbar';

/**
 * Layout dasar untuk semua halaman /dashboard.
 * Hanya merender chrome (navbar + container); routing dan logic per role
 * tetap ditangani oleh masing-masing halaman.
 */
export default function DashboardLayout({ children }: { children: ReactNode }) {
  const { user } = useAuth();

  // Selama sesi belum siap kembalikan null — proteksi rute dilakukan oleh AuthProvider.
  if (!user) return null;

  return (
    <div className="flex flex-col min-h-screen bg-[var(--bg-base)]">
      <TopNavbar />
      <main className="flex-1 overflow-y-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 animate-fade-in">
          {children}
        </div>
      </main>
    </div>
  );
}
