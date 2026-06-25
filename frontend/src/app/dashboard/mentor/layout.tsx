'use client';

import type { ReactNode } from 'react';
import RoleGuard from '@/components/layouts/RoleGuard';

/** Segmen /dashboard/mentor — khusus Mentor. */
export default function MentorSegmentLayout({ children }: { children: ReactNode }) {
  return <RoleGuard allow={['MENTOR']}>{children}</RoleGuard>;
}
