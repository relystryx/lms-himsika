'use client';

import type { ReactNode } from 'react';
import RoleGuard from '@/components/layouts/RoleGuard';

/**
 * Editor course & lesson (`/dashboard/course/...`) — khusus Mentor dan Admin.
 * Student menikmati course lewat halaman publik `/course/[id]` dan lesson
 * player di route group `(viewer)`, bukan editor ini.
 */
export default function CourseEditorSegmentLayout({ children }: { children: ReactNode }) {
  return <RoleGuard allow={['MENTOR', 'ADMIN', 'ROOT_ADMIN']}>{children}</RoleGuard>;
}
