import prisma from '../../lib/prisma.js';

interface PublishedLesson {
  id: string;
  title?: string;
  order?: number;
  type?: string;
}
interface PublishedModule {
  id: string;
  title: string;
  order?: number;
  lessons?: PublishedLesson[];
}
interface PublishedData {
  modules?: PublishedModule[];
}

export const progressService = {
  async markComplete(userId: string, lessonId: string) {
    const lesson = await prisma.lesson.findUnique({
      where: { id: lessonId },
      include: { module: true },
    });
    if (!lesson) throw { statusCode: 404, message: 'Lesson tidak ditemukan' };

    const enrolled = await prisma.enrollment.findUnique({
      where: { userId_courseId: { userId, courseId: lesson.module.courseId } },
    });
    if (!enrolled) throw { statusCode: 403, message: 'Anda belum terdaftar di course ini' };
    if (enrolled.status !== 'ENROLLED') {
      throw { statusCode: 403, message: 'Status enrollment tidak aktif' };
    }

    // Susun daftar module beserta urutannya. Prioritaskan publishedData kalau ada
    // supaya gating konsisten dengan apa yang student lihat.
    const courseData = await prisma.course.findUnique({
      where: { id: lesson.module.courseId },
      select: { publishedData: true },
    });

    let allModules: PublishedModule[];
    if (courseData?.publishedData) {
      allModules = ((courseData.publishedData as PublishedData).modules ?? []) as PublishedModule[];
    } else {
      const dbModules = await prisma.module.findMany({
        where: { courseId: lesson.module.courseId, isDeleted: false },
        orderBy: { order: 'asc' },
        include: {
          lessons: { where: { isDeleted: false }, orderBy: { order: 'asc' }, select: { id: true } },
        },
      });
      allModules = dbModules.map((m) => ({ id: m.id, title: m.title, lessons: m.lessons }));
    }

    const currentModuleIndex = allModules.findIndex((m) => m.id === lesson.module.id);
    if (currentModuleIndex > 0) {
      const prevModule = allModules[currentModuleIndex - 1];
      const prevIds = (prevModule.lessons ?? []).map((l) => l.id);
      const completed = await prisma.progress.count({
        where: { userId, lessonId: { in: prevIds } },
      });
      if (completed < prevIds.length) {
        throw {
          statusCode: 400,
          message: 'Selesaikan seluruh lesson di module sebelumnya terlebih dahulu',
        };
      }
    }

    const currentModule = allModules[currentModuleIndex];
    const lessonsInModule = currentModule?.lessons ?? [];
    const currentLessonIdx = lessonsInModule.findIndex((l) => l.id === lessonId);
    if (currentLessonIdx > 0) {
      const previousIds = lessonsInModule.slice(0, currentLessonIdx).map((l) => l.id);
      const completed = await prisma.progress.count({
        where: { userId, lessonId: { in: previousIds } },
      });
      if (completed < previousIds.length) {
        throw {
          statusCode: 400,
          message: 'Selesaikan lesson sebelumnya terlebih dahulu di module ini',
        };
      }
    }

    const existing = await prisma.progress.findUnique({
      where: { userId_lessonId: { userId, lessonId } },
    });
    if (existing) throw { statusCode: 409, message: 'Lesson sudah ditandai selesai' };

    return prisma.progress.create({
      data: { userId, lessonId },
      include: { lesson: { select: { id: true, title: true } } },
    });
  },

  async getCourseProgress(userId: string, courseId: string) {
    const course = await prisma.course.findUnique({
      where: { id: courseId },
      select: {
        title: true,
        publishedData: true,
        modules: {
          where: { isDeleted: false },
          include: {
            lessons: {
              where: { isDeleted: false },
              select: { id: true, title: true, order: true, type: true },
              orderBy: { order: 'asc' },
            },
          },
          orderBy: { order: 'asc' },
        },
      },
    });
    if (!course) throw { statusCode: 404, message: 'Course tidak ditemukan' };

    const modulesSource = course.publishedData
      ? ((course.publishedData as PublishedData).modules ?? [])
      : (course.modules as unknown as PublishedModule[]);

    const validLessonIds = new Set<string>(
      modulesSource.flatMap((m) => (m.lessons ?? []).map((l) => l.id)),
    );

    const completed = await prisma.progress.findMany({
      where: { userId, lesson: { module: { courseId } } },
      select: { lessonId: true },
    });
    const completedIds = new Set(
      completed.filter((p) => validLessonIds.has(p.lessonId)).map((p) => p.lessonId),
    );

    const modules = modulesSource.map((mod) => ({
      id: mod.id,
      title: mod.title,
      order: mod.order,
      lessons: (mod.lessons ?? []).map((l) => ({ ...l, completed: completedIds.has(l.id) })),
    }));

    const totalLessons = validLessonIds.size;
    const completedCount = completedIds.size;

    return {
      courseId,
      courseTitle: course.title,
      totalLessons,
      completedLessons: completedCount,
      percentage: totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0,
      modules,
    };
  },
};
