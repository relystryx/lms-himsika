import { redirect } from 'next/navigation';

/** /dashboard/admin — redirect ke halaman utama admin (kelola akun). */
export default function AdminDashboardRedirect() {
  redirect('/dashboard/admin/accounts');
}
