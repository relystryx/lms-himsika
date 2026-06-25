'use client';

import type { ReactNode } from 'react';
import DashboardLayout from '@/components/layouts/DashboardLayout';

/**
 * Layout segmen /dashboard — render chrome dashboard untuk semua halaman
 * di bawahnya (per role).
 */
export default function DashboardSegmentLayout({ children }: { children: ReactNode }) {
  return <DashboardLayout>{children}</DashboardLayout>;
}
