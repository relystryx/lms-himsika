import prisma from '../../lib/prisma.js';
import { emitToUser } from '../../lib/socket.js';
import { trySendTemplated } from '../../lib/mailer.js';

/**
 * Email best-effort ke mentor atas keputusan publikasi course. Hanya ke mentor
 * (bukan blast ke seluruh student) demi konsistensi kebijakan email & anti-spam
 * (T2-2, §4.2.3).
 */
async function emailCoursePublishDecision(args: {
  mentorId: string;
  courseTitle: string;
  approved: boolean;
  wasUpdate: boolean;
  note?: string;
}) {
  const mentor = await prisma.user.findUnique({
    where: { id: args.mentorId },
    select: { email: true, name: true },
  });
  if (!mentor?.email) return;

  const subjectAction = args.approved ? 'Disetujui' : 'Ditolak';
  const scope = args.wasUpdate ? 'Update Course' : 'Course';
  const body = args.approved
    ? `<p>${scope} <strong>${args.courseTitle}</strong> telah <strong>disetujui</strong> dan kini tayang.</p>${args.note ? `<p><strong>Catatan:</strong> ${args.note}</p>` : ''}`
    : `<p>${scope} <strong>${args.courseTitle}</strong> <strong>ditolak</strong>. Silakan revisi dan ajukan kembali.</p>${args.note ? `<p><strong>Catatan:</strong> ${args.note}</p>` : ''}`;

  await trySendTemplated({
    to: mentor.email,
    subject: `LMS HIMSIKA — ${scope} ${subjectAction}`,
    heading: `${scope} ${subjectAction}`,
    greeting: `Halo ${mentor.name ?? ''},`.trim(),
    body,
  });
}

type CourseView = 'draft' | 'snapshot' | 'published';

interface PublishedLesson {
  id: string;
  title?: string;
  type?: string;
  order?: number;
}
interface PublishedModule {
  id: string;
  title: string;
  order?: number;
  lessons?: PublishedLesson[];
}
interface PublishedData {
  title?: string;
  description?: string;
  thumbnail?: string;
  modules?: PublishedModule[];
}

function isStaff(role: string) {
  return role === 'ADMIN' || role === 'ROOT_ADMIN';
}

async function assertCourseEditor(courseId: string, userId: string, userRole: string) {
  const course = await prisma.course.findUnique({ where: { id: courseId } });
  if (!course) throw { statusCode: 404, message: 'Course tidak ditemukan' };
  if (!isStaff(userRole) && course.mentorId !== userId) {
    throw { statusCode: 403, message: 'Anda bukan pemilik course ini' };
  }
  return course;
}

export const courseService = {
  // ── Course ──

  async create(
    data: { title: string; description?: string },
    mentorId: string,
    thumbnailPath?: string,
  ) {
    const course = await prisma.course.create({
      data: {
        title: data.title,
        description: data.description,
        thumbnail: thumbnailPath ?? null,
        mentorId,
      },
      include: { mentor: { select: { id: true, name: true, email: true, avatarUrl: true } } },
    });

    // Root admin selalu otomatis jadi kontributor approved.
    const rootAdmins = await prisma.user.findMany({
      where: { role: 'ROOT_ADMIN' },
      select: { id: true },
    });
    const toAdd = rootAdmins
      .filter((a) => a.id !== mentorId)
      .map((a) => ({ courseId: course.id, userId: a.id }));
    if (toAdd.length > 0) {
      await prisma.courseContributor.createMany({ data: toAdd, skipDuplicates: true });
    }

    return course;
  },

  async getAll(userRole: string, userId: string, search?: string, status?: string) {
    const where: Record<string, unknown> = {};
    // Filter eksplisit status=PUBLISHED dipakai halaman jelajah (browse) — hanya
    // tampilkan course yang sudah/sedang terpublikasi, termasuk milik sendiri.
    // Course draft/pending milik mentor tidak ikut karena sudah ada di "Course Saya".
    if (status === 'PUBLISHED') {
      where.status = { in: ['PUBLISHED', 'UPDATE'] };
    } else if (userRole === 'STUDENT') {
      where.status = { in: ['PUBLISHED', 'UPDATE'] };
    } else if (userRole === 'MENTOR') {
      where.OR = [
        { status: { in: ['PUBLISHED', 'UPDATE'] } },
        { mentorId: userId },
        { contributors: { some: { userId } } },
      ];
    }

    if (search?.trim()) {
      const q = search.trim();
      const searchConditions = [
        { title: { contains: q, mode: 'insensitive' as const } },
        { description: { contains: q, mode: 'insensitive' as const } },
      ];
      if (where.OR) {
        where.AND = [{ OR: where.OR }, { OR: searchConditions }];
        delete where.OR;
      } else {
        where.OR = searchConditions;
      }
    }

    const courses = await prisma.course.findMany({
      where,
      include: {
        mentor: { select: { id: true, name: true, email: true, avatarUrl: true } },
        _count: {
          select: {
            enrollments: true,
            modules: { where: { isDeleted: false } },
          },
        },
        modules: {
          where: { isDeleted: false },
          include: { _count: { select: { lessons: { where: { isDeleted: false } } } } },
        },
        contributors: { select: { userId: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Student: pakai snapshot publishedData supaya jumlah module/lesson sinkron
    // dengan apa yang benar-benar dia lihat di detail course.
    if (userRole === 'STUDENT') {
      const withPublished = await prisma.course.findMany({
        where: { id: { in: courses.map((c) => c.id) } },
        select: { id: true, publishedData: true },
      });
      const pubMap = new Map(
        withPublished.map((c) => [c.id, c.publishedData as PublishedData | null]),
      );

      return courses.map((course) => {
        const pub = pubMap.get(course.id);
        if (!pub) return course;
        const pubModules = pub.modules ?? [];
        const totalLessons = pubModules.reduce((sum, m) => sum + (m.lessons?.length ?? 0), 0);
        return {
          ...course,
          title: pub.title ?? course.title,
          description: pub.description ?? course.description,
          thumbnail: pub.thumbnail ?? course.thumbnail,
          _count: { ...course._count, modules: pubModules.length },
          modules: pubModules.map((m) => ({ _count: { lessons: m.lessons?.length ?? 0 } })),
          _publishedTotalLessons: totalLessons,
        };
      });
    }

    return courses;
  },

  async getPendingCount() {
    return prisma.course.count({ where: { status: { in: ['PENDING', 'UPDATE'] } } });
  },

  async getById(id: string, view: CourseView = 'draft') {
    const course = await prisma.course.findUnique({
      where: { id },
      include: {
        mentor: { select: { id: true, name: true, email: true, avatarUrl: true, bio: true } },
        modules: {
          where: { isDeleted: false },
          orderBy: { order: 'asc' },
          include: {
            lessons: {
              where: { isDeleted: false },
              orderBy: { order: 'asc' },
              select: { id: true, title: true, order: true, type: true },
            },
          },
        },
        _count: { select: { enrollments: true } },
        contributors: {
          include: { user: { select: { id: true, name: true, avatarUrl: true } } },
        },
        reviewers: {
          where: { status: 'APPROVED' },
          include: {
            user: { select: { id: true, name: true, avatarUrl: true, role: true, email: true } },
          },
        },
      },
    });
    if (!course) throw { statusCode: 404, message: 'Course tidak ditemukan' };

    // Mode draft pakai data dari DB. Snapshot/published pakai JSON tersimpan.
    const snapshotSource =
      view === 'snapshot' && course.snapshotData
        ? (course.snapshotData as PublishedData)
        : view === 'published' && course.publishedData
          ? (course.publishedData as PublishedData)
          : null;

    const result = course as unknown as Omit<typeof course, 'modules'> & {
      modules: PublishedModule[] | typeof course.modules;
    };

    if (snapshotSource) {
      result.modules = snapshotSource.modules ?? [];
      if (snapshotSource.title) result.title = snapshotSource.title;
      if (snapshotSource.description !== undefined) {
        result.description = snapshotSource.description ?? null;
      }
      if (snapshotSource.thumbnail !== undefined) {
        result.thumbnail = snapshotSource.thumbnail ?? null;
      }
    }

    const modules = result.modules as PublishedModule[];
    const totalLessons = modules.reduce((sum, m) => sum + (m.lessons?.length ?? 0), 0);

    // Buang field JSON internal sebelum dikirim ke client.
    const {
      snapshotData: _s,
      publishedData: _p,
      ...rest
    } = result as typeof course & {
      snapshotData: unknown;
      publishedData: unknown;
    };
    return { ...rest, totalLessons };
  },

  async update(
    id: string,
    data: Record<string, unknown>,
    userId: string,
    userRole: string,
    thumbnailPath?: string,
  ) {
    await assertCourseEditor(id, userId, userRole);
    const updateData: Record<string, unknown> = { ...data };
    if (thumbnailPath) updateData.thumbnail = thumbnailPath;
    return prisma.course.update({ where: { id }, data: updateData });
  },

  async delete(id: string, userId: string, userRole: string) {
    const course = await assertCourseEditor(id, userId, userRole);
    if (!isStaff(userRole) && course.status !== 'DRAFT' && course.status !== 'ARCHIVED') {
      throw {
        statusCode: 400,
        message: 'Course dengan status ini tidak bisa dihapus permanen oleh creator',
      };
    }
    await prisma.course.delete({ where: { id } });
    return { id };
  },

  async updateStatus(id: string, status: string, userId: string, userRole: string) {
    await assertCourseEditor(id, userId, userRole);
    // Non-staff (mentor pemilik) tidak boleh memindah course ke status alur-review
    // lewat endpoint ini. Publikasi wajib melalui request-publish → approve-publish
    // (wewenang admin). Mentor hanya boleh DRAFT (kembali ke draf) atau ARCHIVED.
    if (!isStaff(userRole)) {
      const allowedForOwner = ['DRAFT', 'ARCHIVED'];
      if (!allowedForOwner.includes(status)) {
        throw {
          statusCode: 403,
          message:
            'Publikasi course hanya dapat dilakukan admin melalui alur peninjauan. ' +
            'Gunakan pengajuan publikasi untuk menerbitkan course.',
        };
      }
    }
    return prisma.course.update({
      where: { id },
      data: { status: status as 'DRAFT' | 'PENDING' | 'UPDATE' | 'PUBLISHED' | 'ARCHIVED' },
      select: { id: true, title: true, status: true },
    });
  },

  // ── Publish workflow ──

  async requestPublish(id: string, userId: string) {
    const course = await prisma.course.findUnique({
      where: { id },
      include: {
        modules: {
          where: { isDeleted: false },
          orderBy: { order: 'asc' },
          include: { lessons: { where: { isDeleted: false }, orderBy: { order: 'asc' } } },
        },
      },
    });
    if (!course) throw { statusCode: 404, message: 'Course tidak ditemukan' };
    if (course.mentorId !== userId) {
      throw { statusCode: 403, message: 'Anda bukan pemilik course ini' };
    }
    if (
      course.status !== 'DRAFT' &&
      course.status !== 'PUBLISHED' &&
      course.status !== 'ARCHIVED'
    ) {
      throw { statusCode: 400, message: 'Course sedang dalam proses review' };
    }
    const validModules = course.modules.filter((m) => m.lessons.length > 0);
    if (validModules.length === 0) {
      throw {
        statusCode: 400,
        message: 'Course harus memiliki minimal 1 module berisi lesson sebelum diajukan',
      };
    }

    const newStatus = course.status === 'PUBLISHED' ? 'UPDATE' : 'PENDING';
    const snapshotData = {
      title: course.title,
      description: course.description,
      thumbnail: course.thumbnail,
      modules: course.modules,
    };

    const updated = await prisma.course.update({
      where: { id },
      data: { status: newStatus, snapshotData },
      select: { id: true, title: true, status: true, mentor: { select: { name: true } } },
    });

    const admins = await prisma.user.findMany({
      where: { role: { in: ['ADMIN', 'ROOT_ADMIN'] } },
      select: { id: true },
    });
    if (admins.length > 0) {
      const isUpdate = course.status === 'PUBLISHED';
      const notifications = await prisma.$transaction(
        admins.map((admin) =>
          prisma.notification.create({
            data: {
              userId: admin.id,
              type: 'COURSE_PUBLISH_REQUEST',
              title: isUpdate ? 'Pengajuan Update Course' : 'Pengajuan Publikasi Course',
              message: `Course "${updated.title}" diajukan untuk ${isUpdate ? 'diupdate' : 'dipublikasikan'}. Silakan review.`,
              data: { courseId: id, courseTitle: updated.title, mentorName: updated.mentor.name },
            },
          }),
        ),
      );
      notifications.forEach((notif, i) => {
        emitToUser(admins[i].id, 'CoursePublishRequested', { notification: notif });
      });
    }

    return updated;
  },

  async approvePublish(id: string, adminId: string, message?: string) {
    const [course, admin] = await Promise.all([
      prisma.course.findUnique({ where: { id } }),
      prisma.user.findUnique({ where: { id: adminId }, select: { name: true } }),
    ]);
    if (!course) throw { statusCode: 404, message: 'Course tidak ditemukan' };
    if (course.status !== 'PENDING' && course.status !== 'UPDATE') {
      throw { statusCode: 400, message: 'Course tidak sedang menunggu review' };
    }
    const adminName = admin?.name ?? 'Admin';
    const wasUpdate = course.status === 'UPDATE';

    await prisma.course.update({
      where: { id },
      data: { status: 'PUBLISHED', publishedData: course.snapshotData ?? undefined },
    });

    // Auto-buat group chat saat course pertama kali published.
    const existingGroup = await prisma.chatGroup.findUnique({ where: { courseId: id } });
    if (!existingGroup) {
      const chatGroup = await prisma.chatGroup.create({
        data: { name: `Grup ${course.title}`, courseId: id },
      });
      const [superAdmins, reviewers] = await Promise.all([
        prisma.user.findMany({
          where: { role: 'ROOT_ADMIN', status: 'ACTIVE' },
          select: { id: true },
        }),
        prisma.courseReviewer.findMany({
          where: { courseId: id, status: 'APPROVED' },
          select: { userId: true },
        }),
      ]);
      const memberIds = new Set<string>([course.mentorId]);
      superAdmins.forEach((a) => memberIds.add(a.id));
      reviewers.forEach((r) => memberIds.add(r.userId));
      await prisma.chatGroupMember.createMany({
        data: Array.from(memberIds).map((userId) => ({ groupId: chatGroup.id, userId })),
        skipDuplicates: true,
      });
    }

    const mentorNotif = await prisma.notification.create({
      data: {
        userId: course.mentorId,
        type: 'COURSE_APPROVED',
        title: wasUpdate ? 'Update Course Disetujui' : 'Course Disetujui',
        message: wasUpdate
          ? `Pengajuan update untuk course "${course.title}" telah disetujui oleh ${adminName}.${message ? ` Catatan: ${message}` : ''}`
          : `Course "${course.title}" telah disetujui oleh ${adminName} dan kini sudah tayang.${message ? ` Catatan: ${message}` : ''}`,
        data: { courseId: id, courseTitle: course.title },
      },
    });
    emitToUser(course.mentorId, 'CourseApproved', { notification: mentorNotif });
    await emailCoursePublishDecision({
      mentorId: course.mentorId,
      courseTitle: course.title,
      approved: true,
      wasUpdate,
      note: message,
    });

    // Notifikasi ke semua student aktif tentang course baru / update.
    const activeStudents = await prisma.user.findMany({
      where: { role: 'STUDENT', status: 'ACTIVE' },
      select: { id: true },
    });
    if (activeStudents.length > 0) {
      const studentNotifs = await prisma.$transaction(
        activeStudents.map((s) =>
          prisma.notification.create({
            data: {
              userId: s.id,
              type: 'NEW_COURSE_PUBLISHED',
              title: wasUpdate ? 'Course Telah Diperbarui' : 'Course Baru Tersedia',
              message: wasUpdate
                ? `Course "${course.title}" baru saja mendapatkan update konten terbaru.`
                : `Course "${course.title}" baru saja dipublikasikan dan siap untuk dipelajari.`,
              data: { courseId: id, courseTitle: course.title },
            },
          }),
        ),
      );
      studentNotifs.forEach((notif, i) => {
        emitToUser(activeStudents[i].id, 'NewCoursePublished', { notification: notif });
      });
    }

    return { status: 'PUBLISHED' };
  },

  async rejectPublish(id: string, _adminId: string, reason?: string) {
    const course = await prisma.course.findUnique({ where: { id } });
    if (!course) throw { statusCode: 404, message: 'Course tidak ditemukan' };
    if (course.status !== 'PENDING' && course.status !== 'UPDATE') {
      throw { statusCode: 400, message: 'Course tidak sedang menunggu review' };
    }

    const revertStatus = course.status === 'UPDATE' ? 'PUBLISHED' : 'ARCHIVED';
    await prisma.course.update({ where: { id }, data: { status: revertStatus } });

    const wasUpdate = course.status === 'UPDATE';
    const notif = await prisma.notification.create({
      data: {
        userId: course.mentorId,
        type: 'COURSE_REJECTED',
        title: wasUpdate ? 'Update Course Ditolak' : 'Course Ditolak',
        message: wasUpdate
          ? `Pengajuan update untuk course "${course.title}" ditolak. ${reason ? `Catatan: ${reason}` : 'Silakan revisi draf update Anda.'}`
          : `Course "${course.title}" ditolak. ${reason ? `Catatan: ${reason}` : 'Silakan revisi dan ajukan kembali.'}`,
        data: { courseId: id, courseTitle: course.title },
      },
    });
    emitToUser(course.mentorId, 'CourseRejected', { notification: notif });
    await emailCoursePublishDecision({
      mentorId: course.mentorId,
      courseTitle: course.title,
      approved: false,
      wasUpdate,
      note: reason,
    });

    return { status: revertStatus };
  },

  // ── Module ──

  async createModule(
    courseId: string,
    data: { title: string; order?: number },
    userId: string,
    userRole: string,
  ) {
    await assertCourseEditor(courseId, userId, userRole);
    const order = data.order ?? (await prisma.module.count({ where: { courseId } })) + 1;
    return prisma.module.create({ data: { title: data.title, order, courseId } });
  },

  async updateModule(
    courseId: string,
    moduleId: string,
    data: Record<string, unknown>,
    userId: string,
    userRole: string,
  ) {
    await assertCourseEditor(courseId, userId, userRole);
    return prisma.module.update({ where: { id: moduleId }, data });
  },

  async deleteModule(courseId: string, moduleId: string, userId: string, userRole: string) {
    await assertCourseEditor(courseId, userId, userRole);
    await prisma.module.update({ where: { id: moduleId }, data: { isDeleted: true } });
    await prisma.lesson.updateMany({ where: { moduleId }, data: { isDeleted: true } });
    return { id: moduleId };
  },

  // ── Lesson ──

  async createLesson(
    courseId: string,
    moduleId: string,
    data: {
      title: string;
      content?: string;
      type?: string;
      quizData?: unknown;
      submissionConfig?: unknown;
      order?: number;
    },
    userId: string,
    userRole: string,
  ) {
    await assertCourseEditor(courseId, userId, userRole);
    const order = data.order ?? (await prisma.lesson.count({ where: { moduleId } })) + 1;
    return prisma.lesson.create({
      data: {
        title: data.title,
        content: data.content,
        type: (data.type as 'CONTENT' | 'QUIZ' | 'SUBMISSION') ?? 'CONTENT',
        quizData: data.quizData ? (data.quizData as object) : undefined,
        submissionConfig: data.submissionConfig ? (data.submissionConfig as object) : undefined,
        order,
        moduleId,
      },
    });
  },

  async getLessonById(lessonId: string) {
    const lesson = await prisma.lesson.findUnique({
      where: { id: lessonId },
      include: {
        module: { include: { course: { select: { id: true, title: true, mentorId: true } } } },
      },
    });
    if (!lesson) throw { statusCode: 404, message: 'Lesson tidak ditemukan' };
    return lesson;
  },

  async getLessonFlat(courseId: string, lessonId: string, view: CourseView = 'draft') {
    const course = await prisma.course.findUnique({
      where: { id: courseId },
      select: { id: true, snapshotData: true, publishedData: true },
    });
    if (!course) throw { statusCode: 404, message: 'Course tidak ditemukan' };

    const source =
      view === 'snapshot'
        ? course.snapshotData
        : view === 'published'
          ? course.publishedData
          : null;
    if (source) {
      const pub = source as PublishedData;
      for (const mod of pub.modules ?? []) {
        const found = mod.lessons?.find((l) => l.id === lessonId);
        if (found) {
          return { ...found, module: { id: mod.id, title: mod.title, courseId } };
        }
      }
    }

    const lesson = await prisma.lesson.findUnique({
      where: { id: lessonId },
      include: {
        module: { include: { course: { select: { id: true, title: true, mentorId: true } } } },
      },
    });
    if (!lesson) throw { statusCode: 404, message: 'Lesson tidak ditemukan' };
    if (lesson.module.courseId !== courseId) {
      throw { statusCode: 404, message: 'Lesson tidak ditemukan di course ini' };
    }
    return lesson;
  },

  async updateLesson(
    courseId: string,
    _moduleId: string,
    lessonId: string,
    data: Record<string, unknown>,
    userId: string,
    userRole: string,
  ) {
    await assertCourseEditor(courseId, userId, userRole);
    return prisma.lesson.update({ where: { id: lessonId }, data });
  },

  async deleteLesson(
    courseId: string,
    _moduleId: string,
    lessonId: string,
    userId: string,
    userRole: string,
  ) {
    await assertCourseEditor(courseId, userId, userRole);
    await prisma.lesson.update({ where: { id: lessonId }, data: { isDeleted: true } });
    return { id: lessonId };
  },

  // ── Quiz attempt ──

  async startQuiz(courseId: string, lessonId: string, userId: string) {
    const lesson = await prisma.lesson.findUnique({
      where: { id: lessonId },
      include: { module: true },
    });
    if (!lesson) throw { statusCode: 404, message: 'Lesson tidak ditemukan' };
    if (lesson.module.courseId !== courseId) {
      throw { statusCode: 404, message: 'Lesson tidak ditemukan di course ini' };
    }
    if (lesson.type !== 'QUIZ' || !lesson.quizData) {
      throw { statusCode: 400, message: 'Lesson ini bukan tipe Quiz' };
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (user?.role === 'STUDENT') {
      const enrolled = await prisma.enrollment.findUnique({
        where: { userId_courseId: { userId, courseId } },
      });
      if (!enrolled) {
        throw { statusCode: 403, message: 'Anda belum terdaftar di course ini' };
      }
    }

    const quizData = lesson.quizData as {
      passingGrade?: number;
      duration?: number;
      displayCount?: number;
      questions: { id: string; question: string; options: string[]; correctIndex: number }[];
    };

    const all = quizData.questions;
    const displayCount = quizData.displayCount ?? all.length;
    const shuffled = [...all].sort(() => Math.random() - 0.5);
    const selected = shuffled.slice(0, Math.min(displayCount, all.length));

    const attempt = await prisma.quizAttempt.create({
      data: {
        userId,
        lessonId,
        questionIds: selected.map((q) => q.id) as unknown as object,
        totalQuestions: selected.length,
      },
    });

    return {
      attemptId: attempt.id,
      duration: quizData.duration ?? 600,
      passingGrade: quizData.passingGrade ?? 75,
      totalQuestions: selected.length,
      questions: selected.map((q) => ({ id: q.id, question: q.question, options: q.options })),
      startedAt: attempt.startedAt,
    };
  },

  async submitQuiz(
    courseId: string,
    lessonId: string,
    attemptId: string,
    answers: Record<string, number>,
    userId: string,
  ) {
    const attempt = await prisma.quizAttempt.findUnique({
      where: { id: attemptId },
      include: { lesson: { include: { module: true } } },
    });
    if (!attempt) throw { statusCode: 404, message: 'Attempt quiz tidak ditemukan' };
    if (attempt.userId !== userId) throw { statusCode: 403, message: 'Tidak diizinkan' };
    if (attempt.lessonId !== lessonId || attempt.lesson.module.courseId !== courseId) {
      throw { statusCode: 400, message: 'Data attempt tidak valid' };
    }
    if (attempt.completedAt) throw { statusCode: 400, message: 'Quiz sudah diselesaikan' };

    const quizData = attempt.lesson.quizData as {
      passingGrade?: number;
      questions: { id: string; question: string; options: string[]; correctIndex: number }[];
    };
    const questionIds = attempt.questionIds as string[];
    const qMap = new Map(quizData.questions.map((q) => [q.id, q]));

    let correct = 0;
    for (const qId of questionIds) {
      const q = qMap.get(qId);
      if (q && answers[qId] === q.correctIndex) correct++;
    }

    const score = Math.round((correct / questionIds.length) * 100);
    const passingGrade = quizData.passingGrade ?? 75;
    const passed = score >= passingGrade;

    const updated = await prisma.quizAttempt.update({
      where: { id: attemptId },
      data: {
        answers: answers as unknown as object,
        score,
        passed,
        completedAt: new Date(),
      },
    });

    const details = questionIds.map((qId) => {
      const q = qMap.get(qId);
      return {
        questionId: qId,
        question: q?.question ?? '',
        options: q?.options ?? [],
        selectedIndex: answers[qId] ?? -1,
        correctIndex: q?.correctIndex ?? -1,
        isCorrect: q ? answers[qId] === q.correctIndex : false,
      };
    });

    return {
      attemptId: updated.id,
      score,
      totalQuestions: questionIds.length,
      correctCount: correct,
      passed,
      passingGrade,
      completedAt: updated.completedAt,
      details,
    };
  },

  async getQuizAttempts(courseId: string, lessonId: string, userId: string) {
    return prisma.quizAttempt.findMany({
      where: { lessonId, userId, lesson: { module: { courseId } } },
      orderBy: { startedAt: 'desc' },
      select: {
        id: true,
        score: true,
        totalQuestions: true,
        passed: true,
        startedAt: true,
        completedAt: true,
        answers: true,
        questionIds: true,
      },
    });
  },

  async getQuizAttemptDetail(attemptId: string, userId: string) {
    const attempt = await prisma.quizAttempt.findUnique({
      where: { id: attemptId },
      include: {
        lesson: {
          select: {
            id: true,
            title: true,
            quizData: true,
            module: { select: { courseId: true } },
          },
        },
      },
    });
    if (!attempt) throw { statusCode: 404, message: 'Attempt tidak ditemukan' };
    if (attempt.userId !== userId) throw { statusCode: 403, message: 'Tidak diizinkan' };

    const quizData = attempt.lesson.quizData as {
      questions: { id: string; question: string; options: string[]; correctIndex: number }[];
    };
    const questionIds = attempt.questionIds as string[];
    const answers = (attempt.answers as Record<string, number>) ?? {};

    return {
      id: attempt.id,
      score: attempt.score,
      totalQuestions: attempt.totalQuestions,
      passed: attempt.passed,
      startedAt: attempt.startedAt,
      completedAt: attempt.completedAt,
      details: questionIds.map((qId) => {
        const q = quizData.questions.find((qq) => qq.id === qId);
        return {
          questionId: qId,
          question: q?.question ?? '',
          options: q?.options ?? [],
          selectedIndex: answers[qId] ?? -1,
          correctIndex: q?.correctIndex ?? -1,
          isCorrect: q ? answers[qId] === q.correctIndex : false,
        };
      }),
    };
  },
};
