'use client';

import type { ReactNode } from 'react';
import RoleGuard from '@/components/layouts/RoleGuard';

/** Segmen /dashboard/student — khusus Student. */
export default function StudentSegmentLayout({ children }: { children: ReactNode }) {
  return <RoleGuard allow={['STUDENT']}>{children}</RoleGuard>;
}
