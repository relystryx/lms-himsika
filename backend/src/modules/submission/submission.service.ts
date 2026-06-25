import prisma from '../../lib/prisma.js';
import { trySendTemplated } from '../../lib/mailer.js';
import { emitToUser } from '../../lib/socket.js';

async function assertReviewerAccess(
  userId: string,
  role: string,
  courseId: string,
  mentorId: string,
) {
  if (role === 'ADMIN' || role === 'ROOT_ADMIN') return;
  if (mentorId === userId) return;
  const isContributor = await prisma.courseContributor.findFirst({
    where: { courseId, userId },
  });
  if (isContributor) return;
  const isReviewer = await prisma.courseReviewer.findFirst({
    where: { courseId, userId, status: 'APPROVED' },
  });
  if (isReviewer) return;
  throw {
    statusCode: 403,
    message: 'Anda tidak memiliki akses untuk mereview submission di course ini',
  };
}

async function notifyReviewers(args: {
  courseId: string;
  lessonId: string;
  submissionId: string;
  studentName: string;
  lessonTitle: string;
  courseTitle: string;
}) {
  const course = await prisma.course.findUnique({
    where: { id: args.courseId },
    select: { mentorId: true },
  });
  if (!course) return;

  const [contributors, reviewers] = await Promise.all([
    prisma.courseContributor.findMany({ where: { courseId: args.courseId } }),
    prisma.courseReviewer.findMany({ where: { courseId: args.courseId, status: 'APPROVED' } }),
  ]);

  const userIds = new Set<string>([
    course.mentorId,
    ...contributors.map((c) => c.userId),
    ...reviewers.map((r) => r.userId),
  ]);

  // In-app + realtime ke tiap reviewer (mentor/contributor/approved reviewer).
  // Dibuat per-user agar bisa di-emit realtime (lonceng terisi tanpa refresh, T2-6).
  const recipientIds = Array.from(userIds);
  for (const userId of recipientIds) {
    const notification = await prisma.notification.create({
      data: {
        userId,
        type: 'NEW_SUBMISSION',
        title: 'Submission Baru',
        message: `${args.studentName} mengirim submission untuk lesson "${args.lessonTitle}".`,
        data: { courseId: args.courseId, lessonId: args.lessonId, submissionId: args.submissionId },
      },
    });
    emitToUser(userId, 'NotificationCreated', { notification });
  }

  // Email best-effort ke reviewer saja. Admin (staff) sengaja tidak diikutkan
  // agar email submission tidak membanjiri seluruh admin (anti-spam, §4.2.3).
  if (recipientIds.length > 0) {
    const recipients = await prisma.user.findMany({
      where: { id: { in: recipientIds }, status: 'ACTIVE' },
      select: { email: true },
    });
    const emails = recipients.map((r) => r.email);
    if (emails.length > 0) {
      await trySendTemplated({
        to: Array.from(new Set(emails)),
        subject: `Submission baru: ${args.lessonTitle}`,
        heading: 'Submission baru menunggu review',
        body: `
          <p><strong>${args.studentName}</strong> baru saja mengirim submission untuk lesson
          <strong>${args.lessonTitle}</strong> pada course <strong>${args.courseTitle}</strong>.</p>
          <p>Silakan masuk ke dashboard untuk meninjau.</p>
        `,
      });
    }
  }
}

const submissionInclude = {
  user: { select: { id: true, name: true, email: true, avatarUrl: true } },
  lesson: {
    select: {
      id: true,
      title: true,
      submissionConfig: true,
      module: {
        select: { courseId: true, course: { select: { id: true, title: true, mentorId: true } } },
      },
    },
  },
  reviewer: { select: { id: true, name: true, avatarUrl: true } },
} as const;

async function getReviewerCourseIds(userId: string) {
  const [mentor, contrib, rev] = await Promise.all([
    prisma.course.findMany({ where: { mentorId: userId }, select: { id: true } }),
    prisma.courseContributor.findMany({
      where: { userId },
      select: { courseId: true },
    }),
    prisma.courseReviewer.findMany({
      where: { userId, status: 'APPROVED' },
      select: { courseId: true },
    }),
  ]);
  return [
    ...new Set([
      ...mentor.map((m) => m.id),
      ...contrib.map((c) => c.courseId),
      ...rev.map((r) => r.courseId),
    ]),
  ];
}

export const submissionService = {
  async create(userId: string, data: { lessonId: string; fileUrl?: string }) {
    const lesson = await prisma.lesson.findUnique({
      where: { id: data.lessonId },
      include: { module: { include: { course: true } } },
    });
    if (!lesson) throw { statusCode: 404, message: 'Lesson tidak ditemukan' };
    if (!data.fileUrl) throw { statusCode: 400, message: 'File submission wajib diunggah' };

    const enrolled = await prisma.enrollment.findUnique({
      where: { userId_courseId: { userId, courseId: lesson.module.courseId } },
    });
    if (!enrolled) throw { statusCode: 403, message: 'Anda belum terdaftar di course ini' };

    const active = await prisma.submission.findFirst({
      where: { userId, lessonId: data.lessonId, status: { in: ['PENDING', 'REVIEWED'] } },
    });
    if (active) {
      throw { statusCode: 409, message: 'Anda sudah memiliki submission aktif untuk lesson ini' };
    }
    const accepted = await prisma.submission.findFirst({
      where: { userId, lessonId: data.lessonId, status: 'ACCEPTED' },
    });
    if (accepted) {
      throw { statusCode: 409, message: 'Submission sudah diterima untuk lesson ini' };
    }

    const submission = await prisma.submission.create({
      data: { userId, lessonId: data.lessonId, fileUrl: data.fileUrl },
      include: { lesson: { select: { id: true, title: true } } },
    });

    const student = await prisma.user.findUnique({
      where: { id: userId },
      select: { name: true },
    });
    await notifyReviewers({
      courseId: lesson.module.courseId,
      lessonId: lesson.id,
      submissionId: submission.id,
      studentName: student?.name ?? 'Student',
      lessonTitle: lesson.title,
      courseTitle: lesson.module.course.title,
    });

    return submission;
  },

  async getCourseSubmissions(courseId: string) {
    return prisma.submission.findMany({
      where: { lesson: { module: { courseId } } },
      include: submissionInclude,
      orderBy: { createdAt: 'desc' },
    });
  },

  async getMentorInbox(userId: string) {
    const courseIds = await getReviewerCourseIds(userId);
    if (courseIds.length === 0) return [];
    return prisma.submission.findMany({
      where: { lesson: { module: { courseId: { in: courseIds } } } },
      include: submissionInclude,
      orderBy: { createdAt: 'desc' },
    });
  },

  async getPendingCount(userId: string) {
    const courseIds = await getReviewerCourseIds(userId);
    if (courseIds.length === 0) return 0;
    return prisma.submission.count({
      where: { status: 'PENDING', lesson: { module: { courseId: { in: courseIds } } } },
    });
  },

  async getById(id: string, requesterId: string, requesterRole: string) {
    const submission = await prisma.submission.findUnique({
      where: { id },
      include: submissionInclude,
    });
    if (!submission) throw { statusCode: 404, message: 'Submission tidak ditemukan' };
    // Pemilik submission boleh mengakses; selain itu hanya reviewer berwenang/admin.
    if (submission.userId !== requesterId) {
      await assertReviewerAccess(
        requesterId,
        requesterRole,
        submission.lesson.module.courseId,
        submission.lesson.module.course.mentorId,
      );
    }
    return submission;
  },

  async claim(id: string, reviewerId: string, reviewerRole: string) {
    const submission = await prisma.submission.findUnique({
      where: { id },
      include: { lesson: { include: { module: { include: { course: true } } } } },
    });
    if (!submission) throw { statusCode: 404, message: 'Submission tidak ditemukan' };
    if (submission.status !== 'PENDING') {
      throw { statusCode: 400, message: 'Submission ini sudah diklaim atau direview' };
    }

    const courseId = submission.lesson.module.course.id;
    const mentorId = submission.lesson.module.course.mentorId;
    await assertReviewerAccess(reviewerId, reviewerRole, courseId, mentorId);

    return prisma.submission.update({
      where: { id },
      data: { status: 'REVIEWED', reviewerId },
      include: submissionInclude,
    });
  },

  async review(
    id: string,
    data: {
      status: 'ACCEPTED' | 'REJECTED';
      rating?: number;
      reviewData?: {
        checklist?: { item: string; checked: boolean }[];
        notes?: string;
      };
    },
    reviewerId: string,
    reviewerRole: string,
  ) {
    const submission = await prisma.submission.findUnique({
      where: { id },
      include: {
        lesson: { include: { module: { include: { course: true } } } },
        user: { select: { email: true, name: true } },
      },
    });
    if (!submission) throw { statusCode: 404, message: 'Submission tidak ditemukan' };
    if (submission.status !== 'REVIEWED') {
      throw {
        statusCode: 400,
        message: 'Submission harus dalam status "Sedang Direview" untuk difinalisasi',
      };
    }
    if (
      reviewerRole !== 'ADMIN' &&
      reviewerRole !== 'ROOT_ADMIN' &&
      submission.reviewerId !== reviewerId
    ) {
      throw {
        statusCode: 403,
        message: 'Anda bukan reviewer yang ditugaskan untuk submission ini',
      };
    }

    // Susun ringkasan feedback dari checklist + catatan.
    const rd = data.reviewData;
    let feedback = '';
    if (rd) {
      const parts: string[] = [];
      if (rd.checklist?.length) {
        parts.push(
          '**Checklist**\n' +
            rd.checklist.map((c) => `${c.checked ? '[v]' : '[ ]'} ${c.item}`).join('\n'),
        );
      }
      if (rd.notes) parts.push(`**Catatan reviewer**\n${rd.notes}`);
      feedback = parts.join('\n\n');
    }

    const updated = await prisma.submission.update({
      where: { id },
      data: {
        status: data.status,
        feedback: feedback || undefined,
        rating: data.status === 'ACCEPTED' ? data.rating : undefined,
        reviewData: data.reviewData ? (data.reviewData as object) : undefined,
        reviewerId,
      },
      include: submissionInclude,
    });

    if (data.status === 'ACCEPTED') {
      const existingProgress = await prisma.progress.findUnique({
        where: { userId_lessonId: { userId: submission.userId, lessonId: submission.lessonId } },
      });
      if (!existingProgress) {
        await prisma.progress.create({
          data: { userId: submission.userId, lessonId: submission.lessonId },
        });
      }
    }

    const courseTitle = submission.lesson.module.course.title;
    const lessonTitle = submission.lesson.title;
    const isAccepted = data.status === 'ACCEPTED';

    const studentNotification = await prisma.notification.create({
      data: {
        userId: submission.userId,
        type: isAccepted ? 'SUBMISSION_ACCEPTED' : 'SUBMISSION_REJECTED',
        title: isAccepted ? 'Submission Diterima' : 'Submission Ditolak',
        message: isAccepted
          ? `Submission kamu untuk lesson "${lessonTitle}" pada course "${courseTitle}" telah diterima.`
          : `Submission kamu untuk lesson "${lessonTitle}" pada course "${courseTitle}" ditolak. Silakan perbaiki dan submit ulang.`,
        data: { submissionId: updated.id, lessonId: submission.lessonId },
      },
    });
    // Realtime ke student agar lonceng terisi tanpa perlu refresh (T2-6).
    emitToUser(submission.userId, 'NotificationCreated', { notification: studentNotification });

    if (submission.user.email) {
      await trySendTemplated({
        to: submission.user.email,
        subject: isAccepted
          ? `Submission Diterima — ${lessonTitle}`
          : `Submission Ditolak — ${lessonTitle}`,
        heading: isAccepted ? 'Submission diterima' : 'Submission ditolak',
        greeting: `Halo ${submission.user.name ?? ''},`.trim(),
        body: isAccepted
          ? `<p>Selamat! Submission kamu untuk lesson <strong>${lessonTitle}</strong> pada course <strong>${courseTitle}</strong> telah <strong>diterima</strong>.</p>${rd?.notes ? `<p><strong>Catatan reviewer:</strong> ${rd.notes}</p>` : ''}`
          : `<p>Submission kamu untuk lesson <strong>${lessonTitle}</strong> pada course <strong>${courseTitle}</strong> belum disetujui. Silakan perbaiki dan kirim ulang.</p>${rd?.notes ? `<p><strong>Catatan reviewer:</strong> ${rd.notes}</p>` : ''}`,
      });
    }

    return updated;
  },

  async resubmit(userId: string, lessonId: string, fileUrl: string) {
    const rejected = await prisma.submission.findFirst({
      where: { userId, lessonId, status: 'REJECTED' },
      orderBy: { createdAt: 'desc' },
    });
    if (!rejected) {
      throw { statusCode: 400, message: 'Tidak ada submission ditolak untuk lesson ini' };
    }
    const accepted = await prisma.submission.findFirst({
      where: { userId, lessonId, status: 'ACCEPTED' },
    });
    if (accepted) throw { statusCode: 409, message: 'Submission sudah diterima untuk lesson ini' };
    const active = await prisma.submission.findFirst({
      where: { userId, lessonId, status: { in: ['PENDING', 'REVIEWED'] } },
    });
    if (active) throw { statusCode: 409, message: 'Sudah ada submission aktif' };
    if (!fileUrl) throw { statusCode: 400, message: 'File wajib diunggah' };

    const submission = await prisma.submission.create({
      data: { userId, lessonId, fileUrl },
      include: {
        lesson: { select: { id: true, title: true, module: { include: { course: true } } } },
      },
    });

    const student = await prisma.user.findUnique({
      where: { id: userId },
      select: { name: true },
    });
    await notifyReviewers({
      courseId: submission.lesson.module.courseId,
      lessonId: submission.lesson.id,
      submissionId: submission.id,
      studentName: student?.name ?? 'Student',
      lessonTitle: submission.lesson.title,
      courseTitle: submission.lesson.module.course.title,
    });

    return submission;
  },

  async getHistory(userId: string, lessonId: string) {
    return prisma.submission.findMany({
      where: { userId, lessonId },
      include: { reviewer: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'desc' },
    });
  },
};
