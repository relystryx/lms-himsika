import CourseBrowseView from '@/components/dashboard/CourseBrowseView';

/** /dashboard/student/courses — jelajah katalog course untuk student. */
export default function StudentCoursesPage() {
  return (
    <CourseBrowseView
      detailHrefPrefix="/course"
      title="Jelajah course"
      description="Telusuri seluruh course yang tersedia. Klik untuk melihat detail dan mendaftar."
    />
  );
}
