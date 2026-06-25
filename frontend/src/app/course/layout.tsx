'use client';

import type { ReactNode } from 'react';
import DashboardLayout from '@/components/layouts/DashboardLayout';

/** Halaman detail course untuk student tetap memakai chrome dashboard. */
export default function CourseLayout({ children }: { children: ReactNode }) {
  return <DashboardLayout>{children}</DashboardLayout>;
}
