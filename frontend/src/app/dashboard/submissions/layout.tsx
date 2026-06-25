'use client';

import type { ReactNode } from 'react';
import RoleGuard from '@/components/layouts/RoleGuard';

/** Inbox submission (reviewer) — khusus Mentor dan Admin. */
export default function SubmissionsSegmentLayout({ children }: { children: ReactNode }) {
  return <RoleGuard allow={['MENTOR', 'ADMIN', 'ROOT_ADMIN']}>{children}</RoleGuard>;
}
