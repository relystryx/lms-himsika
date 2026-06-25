'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { PageLoader } from '@/components/ui/Spinner';
import { getDashboardPath, useAuth } from '@/lib/auth';

/** /dashboard — redirect ke dashboard sesuai role user yang login. */
export default function DashboardRootPage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (isLoading || !user) return;
    router.replace(getDashboardPath(user.role));
  }, [user, isLoading, router]);

  return <PageLoader />;
}
