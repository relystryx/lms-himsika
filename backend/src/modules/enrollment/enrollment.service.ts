import prisma from '../../lib/prisma.js';
import { emitToUser } from '../../lib/socket.js';
import { trySendTemplated } from '../../lib/mailer.js';

/**
 * Beritahu student atas keputusan pengajuan keluar course. Ditempatkan di
 * enrollmentService sebagai sumber tunggal agar konsisten baik keputusan lewat
 * REST maupun lewat chat approval (menutup gap T2-3). Kanal: in-app (jaring
 * pengaman) + realtime (kecepatan saat online) + email (jangkauan offline).
 */
async function notifyLeaveDecision(args: {
  studentId: string;
  studentEmail: string;
  studentName: string | null;
  courseId: string;
  courseTitle: string;
  approved: boolean;
}) {
  const title = args.approved ? 'Pengajuan Keluar Disetujui' : 'Pengajuan Keluar Ditolak';
  const message = args.approved
    ? `Pengajuan keluar Anda dari course "${args.courseTitle}" telah disetujui.`
    : `Pengajuan keluar Anda dari course "${args.courseTitle}" ditolak. Anda tetap terdaftar di course ini.`;

  const notification = await prisma.notification.create({
    data: {
      userId: args.studentId,
      type: args.approved ? 'EXIT_APPROVED' : 'EXIT_REJECTED',
      title,
      message,
      data: { courseId: args.courseId },
    },
  });

  emitToUser(args.studentId, 'NotificationCreated', { notification });

  await trySendTemplated({
    to: args.studentEmail,
    subject: `LMS HIMSIKA — ${title}`,
    heading: title,
    greeting: `Halo ${args.studentName ?? ''},`.trim(),
    body: `<p>${message}</p>`,
  });
}

interface PublishedLesson {
  id: string;
  title?: string;
}
interface PublishedModule {
  id: string;
  title: string;
  lessons?: PublishedLesson[];
}
interface PublishedData {
  title?: string;
  description?: string;
  thumbnail?: string;
  modules?: PublishedModule[];
}

async function ensureCourseGroupMember(courseId: string, userId: string) {
  const chatGroup = await prisma.chatGroup.findUnique({ where: { courseId } });
  if (!chatGroup) return;
  await prisma.chatGroupMember.upsert({
    where: { groupId_userId: { groupId: chatGroup.id, userId } },
    create: { groupId: chatGroup.id, userId },
    update: {},
  });
}

async function removeCourseGroupMember(courseId: string, userId: string) {
  const chatGroup = await prisma.chatGroup.findUnique({ where: { courseId } });
  if (!chatGroup) return;
  await prisma.chatGroupMember
    .delete({ where: { groupId_userId: { groupId: chatGroup.id, userId } } })
    .catch(() => {});
}

export const enrollmentService = {
  async enroll(userId: string, courseId: string) {
    const course = await prisma.course.findUnique({ where: { id: courseId } });
    if (!course) throw { statusCode: 404, message: 'Course tidak ditemukan' };
    if (course.status !== 'PUBLISHED') {
      throw { statusCode: 400, message: 'Course belum dipublikasikan' };
    }

    const existing = await prisma.enrollment.findUnique({
      where: { userId_courseId: { userId, courseId } },
    });

    if (existing) {
      if (existing.status === 'REMOVED') {
        const updated = await prisma.enrollment.update({
          where: { id: existing.id },
          data: { status: 'ENROLLED', leaveReason: null, leaveNote: null },
          include: { course: { select: { id: true, title: true } } },
        });
        await ensureCourseGroupMember(courseId, userId);
        return updated;
      }
      throw { statusCode: 409, message: 'Anda sudah terdaftar di course ini' };
    }

    const enrollment = await prisma.enrollment.create({
      data: { userId, courseId },
      include: { course: { select: { id: true, title: true } } },
    });
    await ensureCourseGroupMember(courseId, userId);
    return enrollment;
  },

  async requestLeave(
    userId: string,
    courseId: string,
    data: { leaveReason: string; leaveNote?: string },
  ) {
    const enrollment = await prisma.enrollment.findUnique({
      where: { userId_courseId: { userId, courseId } },
    });
    if (!enrollment) throw { statusCode: 404, message: 'Anda tidak terdaftar di course ini' };
    if (enrollment.status !== 'ENROLLED') {
      throw { statusCode: 400, message: 'Status enrollment tidak valid untuk pengajuan keluar' };
    }

    const course = await prisma.course.findUnique({ where: { id: courseId } });
    if (!course) throw { statusCode: 404, message: 'Course tidak ditemukan' };

    const updatedEnrollment = await prisma.enrollment.update({
      where: { id: enrollment.id },
      data: {
        status: 'PENDING_LEAVE',
        leaveReason: data.leaveReason,
        leaveNote: data.leaveNote ?? null,
      },
      include: {
        course: { select: { id: true, title: true } },
        user: { select: { id: true, name: true, avatarUrl: true } },
      },
    });

    // Buat DM persetujuan otomatis ke mentor.
    const message = await prisma.message.create({
      data: {
        senderId: userId,
        receiverId: course.mentorId,
        content: data.leaveReason,
        type: 'APPROVAL_REQUEST',
        metadata: {
          requestType: 'Keluar Course',
          courseId,
          enrollmentId: enrollment.id,
          status: 'PENDING',
        },
      },
      include: {
        sender: { select: { id: true, name: true, avatarUrl: true, role: true } },
      },
    });

    const notification = await prisma.notification.create({
      data: {
        userId: course.mentorId,
        type: 'EXIT_REQUEST',
        title: 'Pengajuan Keluar Course',
        message: `${updatedEnrollment.user.name ?? 'Seorang student'} mengajukan keluar dari course "${course.title}"`,
        data: { courseId, enrollmentId: enrollment.id, messageId: message.id },
      },
    });

    emitToUser(course.mentorId, 'ExitRequestCreated', {
      notification,
      message,
      enrollment: updatedEnrollment,
    });

    return updatedEnrollment;
  },

  async approveLeave(enrollmentId: string, mentorId: string) {
    const enrollment = await prisma.enrollment.findUnique({
      where: { id: enrollmentId },
      include: { course: true },
    });
    if (!enrollment) throw { statusCode: 404, message: 'Enrollment tidak ditemukan' };
    if (enrollment.course.mentorId !== mentorId) {
      throw { statusCode: 403, message: 'Hanya mentor course ini yang bisa menyetujui' };
    }
    if (enrollment.status !== 'PENDING_LEAVE') {
      throw { statusCode: 400, message: 'Enrollment tidak dalam status pending leave' };
    }

    const updated = await prisma.enrollment.update({
      where: { id: enrollmentId },
      data: { status: 'REMOVED' },
      include: {
        user: { select: { id: true, name: true, email: true, avatarUrl: true } },
        course: { select: { id: true, title: true } },
      },
    });

    await removeCourseGroupMember(enrollment.courseId, enrollment.userId);
    await notifyLeaveDecision({
      studentId: updated.user.id,
      studentEmail: updated.user.email,
      studentName: updated.user.name,
      courseId: updated.course.id,
      courseTitle: updated.course.title,
      approved: true,
    });
    return updated;
  },

  async rejectLeave(enrollmentId: string, mentorId: string) {
    const enrollment = await prisma.enrollment.findUnique({
      where: { id: enrollmentId },
      include: { course: true },
    });
    if (!enrollment) throw { statusCode: 404, message: 'Enrollment tidak ditemukan' };
    if (enrollment.course.mentorId !== mentorId) {
      throw { statusCode: 403, message: 'Hanya mentor course ini yang bisa menolak' };
    }
    if (enrollment.status !== 'PENDING_LEAVE') {
      throw { statusCode: 400, message: 'Enrollment tidak dalam status pending leave' };
    }

    const updated = await prisma.enrollment.update({
      where: { id: enrollmentId },
      data: { status: 'ENROLLED', leaveReason: null, leaveNote: null },
      include: {
        user: { select: { id: true, name: true, email: true, avatarUrl: true } },
        course: { select: { id: true, title: true } },
      },
    });

    await notifyLeaveDecision({
      studentId: updated.user.id,
      studentEmail: updated.user.email,
      studentName: updated.user.name,
      courseId: updated.course.id,
      courseTitle: updated.course.title,
      approved: false,
    });
    return updated;
  },

  async getMyEnrollments(userId: string) {
    const enrollments = await prisma.enrollment.findMany({
      where: { userId, status: { in: ['ENROLLED', 'PENDING_LEAVE'] } },
      include: {
        course: {
          include: {
            mentor: { select: { id: true, name: true, avatarUrl: true } },
            modules: {
              where: { isDeleted: false },
              include: { lessons: { where: { isDeleted: false }, select: { id: true } } },
            },
          },
        },
      },
      orderBy: { enrolledAt: 'desc' },
    });

    return Promise.all(
      enrollments.map(async (enr) => {
        const pub = enr.course.publishedData as unknown as PublishedData | null;
        let totalLessons: number;
        let completedLessons: number;

        if (pub?.modules) {
          totalLessons = pub.modules.reduce((sum, m) => sum + (m.lessons?.length ?? 0), 0);
          const publishedLessonIds = pub.modules.flatMap((m) =>
            (m.lessons ?? []).map((l) => l.id).filter(Boolean),
          );
          completedLessons = await prisma.progress.count({
            where: { userId, lessonId: { in: publishedLessonIds } },
          });
        } else {
          totalLessons = enr.course.modules.reduce((sum, m) => sum + m.lessons.length, 0);
          completedLessons = await prisma.progress.count({
            where: {
              userId,
              lesson: { module: { courseId: enr.courseId }, isDeleted: false },
            },
          });
        }

        return {
          id: enr.id,
          enrolledAt: enr.enrolledAt,
          status: enr.status,
          course: {
            id: enr.course.id,
            title: pub?.title ?? enr.course.title,
            description: pub?.description ?? enr.course.description,
            thumbnail: pub?.thumbnail ?? enr.course.thumbnail,
            status: enr.course.status,
            mentor: enr.course.mentor,
          },
          progress: {
            total: totalLessons,
            completed: completedLessons,
            percentage: totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0,
          },
        };
      }),
    );
  },

  async getCourseParticipants(courseId: string) {
    return prisma.enrollment.findMany({
      where: { courseId },
      include: { user: { select: { id: true, email: true, name: true, avatarUrl: true } } },
      orderBy: { enrolledAt: 'desc' },
    });
  },

  async getLeaveRequests(courseId: string) {
    return prisma.enrollment.findMany({
      where: { courseId, status: 'PENDING_LEAVE' },
      include: {
        user: { select: { id: true, name: true, email: true, avatarUrl: true } },
        course: { select: { id: true, title: true } },
      },
      orderBy: { enrolledAt: 'desc' },
    });
  },
};
