import CourseBrowseView from '@/components/dashboard/CourseBrowseView';

/** /dashboard/mentor/courses — jelajah katalog course publik dari sisi mentor. */
export default function MentorCoursesPage() {
  return (
    <CourseBrowseView
      detailHrefPrefix="/dashboard/mentor/course"
      title="Jelajah course"
      description="Lihat course lain yang ada di LMS HIMSIKA, untuk inspirasi atau pengajuan reviewer."
    />
  );
}
