import prisma from '../../lib/prisma.js';
import { notificationService } from '../notification/notification.service.js';
import { emitToUser } from '../../lib/socket.js';
import { trySendTemplated } from '../../lib/mailer.js';

interface PublishedLesson {
  id: string;
}
interface PublishedModule {
  id: string;
  lessons?: PublishedLesson[];
}
interface PublishedData {
  modules?: PublishedModule[];
}

export const certificateService = {
  async checkAndGenerate(userId: string, courseId: string) {
    const course = await prisma.course.findUnique({
      where: { id: courseId },
      select: {
        id: true,
        title: true,
        publishedData: true,
        modules: {
          where: { isDeleted: false },
          include: { lessons: { where: { isDeleted: false }, select: { id: true } } },
        },
      },
    });
    if (!course) throw { statusCode: 404, message: 'Course tidak ditemukan' };

    const enrolled = await prisma.enrollment.findUnique({
      where: { userId_courseId: { userId, courseId } },
    });
    if (!enrolled) throw { statusCode: 403, message: 'Anda belum terdaftar di course ini' };

    let totalLessons = 0;
    const publishedLessonIds: string[] = [];
    const pub = course.publishedData as unknown as PublishedData | null;
    if (pub?.modules) {
      pub.modules.forEach((m) => {
        m.lessons?.forEach((l) => {
          if (l.id) publishedLessonIds.push(l.id);
        });
      });
      totalLessons = publishedLessonIds.length;
    } else {
      totalLessons = course.modules.reduce((sum, m) => sum + m.lessons.length, 0);
    }

    if (totalLessons === 0) throw { statusCode: 400, message: 'Course belum memiliki lesson' };

    const completedLessons =
      publishedLessonIds.length > 0
        ? await prisma.progress.count({
            where: { userId, lessonId: { in: publishedLessonIds } },
          })
        : await prisma.progress.count({
            where: { userId, lesson: { module: { courseId }, isDeleted: false } },
          });

    if (completedLessons < totalLessons) {
      const percentage = Math.round((completedLessons / totalLessons) * 100);
      throw {
        statusCode: 400,
        message: `Progress belum 100%. Selesai: ${completedLessons}/${totalLessons} (${percentage}%)`,
      };
    }

    const existing = await prisma.certificate.findUnique({
      where: { userId_courseId: { userId, courseId } },
    });
    if (existing) return existing;

    const cert = await prisma.certificate.create({
      data: { userId, courseId, status: 'PENDING' },
      include: {
        user: { select: { id: true, name: true, email: true } },
        course: { select: { id: true, title: true } },
      },
    });

    const [contributors, reviewers, staff] = await Promise.all([
      prisma.courseContributor.findMany({
        where: { courseId },
        include: { user: { select: { id: true, email: true, name: true } } },
      }),
      prisma.courseReviewer.findMany({
        where: { courseId, status: 'APPROVED' },
        include: { user: { select: { id: true, email: true, name: true } } },
      }),
      prisma.user.findMany({
        where: { role: { in: ['ADMIN', 'ROOT_ADMIN'] }, status: 'ACTIVE' },
        select: { id: true, email: true, name: true },
      }),
    ]);

    const notifyUsers = [
      ...contributors.map((c) => c.user),
      ...reviewers.map((r) => r.user),
      ...staff,
    ];
    const unique = Array.from(new Map(notifyUsers.map((u) => [u.id, u])).values());

    for (const u of unique) {
      const notif = await notificationService.create({
        userId: u.id,
        type: 'CERTIFICATE_PENDING',
        title: 'Pengajuan Sertifikat Baru',
        message: `${cert.user.name ?? 'Seorang student'} menyelesaikan course "${cert.course.title}" dan mengajukan sertifikat.`,
        data: { courseId, certificateId: cert.id },
      });
      emitToUser(u.id, 'NotificationCreated', { notification: notif });
    }

    if (unique.length > 0) {
      await trySendTemplated({
        to: unique.map((u) => u.email),
        subject: `Pengajuan Sertifikat — ${cert.course.title}`,
        heading: 'Pengajuan sertifikat baru',
        body: `
          <p>Student <strong>${cert.user.name ?? cert.user.email}</strong> telah menyelesaikan
          course <strong>${cert.course.title}</strong> dan mengajukan penerbitan sertifikat.</p>
          <p>Silakan proses pengajuan di dashboard admin.</p>
        `,
      });
    }

    return cert;
  },

  async getMyCertificates(userId: string) {
    return prisma.certificate.findMany({
      where: { userId },
      include: {
        course: { select: { id: true, title: true, mentor: { select: { name: true } } } },
      },
      orderBy: { issuedAt: 'desc' },
    });
  },

  async getById(id: string, requesterId: string, requesterRole: string) {
    const cert = await prisma.certificate.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, name: true, email: true, avatarUrl: true } },
        course: { select: { id: true, title: true, mentor: { select: { name: true } } } },
      },
    });
    if (!cert) throw { statusCode: 404, message: 'Sertifikat tidak ditemukan' };
    // Hanya pemilik sertifikat dan admin yang boleh mengakses detail.
    const isAdmin = requesterRole === 'ADMIN' || requesterRole === 'ROOT_ADMIN';
    if (cert.userId !== requesterId && !isAdmin) {
      throw { statusCode: 403, message: 'Anda tidak memiliki akses ke sertifikat ini' };
    }
    return cert;
  },

  async getPendingCount() {
    return prisma.certificate.count({ where: { status: 'PENDING' } });
  },

  async getAllForAdmin(status?: string) {
    const where = status && status !== 'ALL' ? { status: status as 'PENDING' | 'SENT' } : {};
    return prisma.certificate.findMany({
      where,
      include: {
        user: { select: { id: true, name: true, email: true } },
        course: { select: { id: true, title: true, mentor: { select: { name: true } } } },
      },
      orderBy: { issuedAt: 'desc' },
    });
  },

  async updateStatus(id: string, data: { status?: string; fileUrl?: string; adminNote?: string }) {
    const cert = await prisma.certificate.findUnique({ where: { id } });
    if (!cert) throw { statusCode: 404, message: 'Sertifikat tidak ditemukan' };

    const updated = await prisma.certificate.update({
      where: { id },
      data: {
        status: data.status as 'PENDING' | 'SENT' | undefined,
        fileUrl: data.fileUrl ?? undefined,
        adminNote: data.adminNote ?? undefined,
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
        course: { select: { id: true, title: true } },
      },
    });

    if (data.status === 'SENT') {
      const notif = await notificationService.create({
        userId: cert.userId,
        type: 'CERTIFICATE_SENT',
        title: 'Sertifikat Tersedia',
        message: `Sertifikat untuk course "${updated.course.title}" sudah tersedia untuk diunduh.`,
        data: { certificateId: id, courseId: cert.courseId },
      });
      emitToUser(cert.userId, 'NotificationCreated', { notification: notif });

      await trySendTemplated({
        to: updated.user.email,
        subject: `Sertifikat Tersedia — ${updated.course.title}`,
        heading: 'Sertifikat kamu sudah tersedia',
        greeting: `Halo ${updated.user.name ?? ''},`.trim(),
        body: `
          <p>Selamat! Sertifikat kamu untuk course <strong>${updated.course.title}</strong> kini
          sudah tersedia di dashboard LMS HIMSIKA.</p>
          ${data.adminNote ? `<p><strong>Catatan:</strong> ${data.adminNote}</p>` : ''}
        `,
      });
    }

    return updated;
  },
};
