'use client';

import type { ReactNode } from 'react';
import RoleGuard from '@/components/layouts/RoleGuard';

/** Detail & penilaian submission (reviewer) — khusus Mentor dan Admin. */
export default function SubmissionSegmentLayout({ children }: { children: ReactNode }) {
  return <RoleGuard allow={['MENTOR', 'ADMIN', 'ROOT_ADMIN']}>{children}</RoleGuard>;
}
