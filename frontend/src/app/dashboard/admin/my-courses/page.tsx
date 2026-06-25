import MyCoursesView from '@/components/dashboard/MyCoursesView';

/**
 * /dashboard/admin/my-courses — admin juga dapat membuat course sendiri
 * yang masuk flow normal DRAFT → PENDING → PUBLISHED.
 * Render komponen shared yang sama dengan halaman mentor.
 */
export default function AdminMyCoursesPage() {
  return <MyCoursesView />;
}
