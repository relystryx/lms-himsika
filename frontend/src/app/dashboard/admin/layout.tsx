'use client';

import type { ReactNode } from 'react';
import RoleGuard from '@/components/layouts/RoleGuard';

/** Segmen /dashboard/admin — khusus Admin dan Root Admin. */
export default function AdminSegmentLayout({ children }: { children: ReactNode }) {
  return <RoleGuard allow={['ADMIN', 'ROOT_ADMIN']}>{children}</RoleGuard>;
}
