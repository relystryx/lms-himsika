import prisma from '../../lib/prisma.js';
import { emitToUser } from '../../lib/socket.js';
import { trySendTemplated } from '../../lib/mailer.js';

export const reviewerService = {
  async apply(courseId: string, userId: string, reason?: string) {
    const course = await prisma.course.findUnique({ where: { id: courseId } });
    if (!course) throw { statusCode: 404, message: 'Course tidak ditemukan' };

    const existing = await prisma.courseReviewer.findUnique({
      where: { courseId_userId: { courseId, userId } },
      include: {
        user: { select: { id: true, name: true, email: true, avatarUrl: true } },
        course: { select: { id: true, title: true } },
      },
    });

    let reviewer;
    if (existing) {
      if (existing.status !== 'REJECTED' && existing.status !== 'REMOVED') {
        throw { statusCode: 409, message: 'Anda sudah mengajukan sebagai reviewer' };
      }
      reviewer = await prisma.courseReviewer.update({
        where: { id: existing.id },
        data: { status: 'PENDING', reason },
        include: {
          user: { select: { id: true, name: true, email: true, avatarUrl: true } },
          course: { select: { id: true, title: true } },
        },
      });
    } else {
      reviewer = await prisma.courseReviewer.create({
        data: { courseId, userId, reason },
        include: {
          user: { select: { id: true, name: true, email: true, avatarUrl: true } },
          course: { select: { id: true, title: true } },
        },
      });
    }

    const message = await prisma.message.create({
      data: {
        senderId: userId,
        receiverId: course.mentorId,
        content: reason ?? 'Saya ingin menjadi reviewer di course ini.',
        type: 'APPROVAL_REQUEST',
        metadata: {
          requestType: 'Reviewer Course',
          courseId,
          reviewerId: reviewer.id,
          status: 'PENDING',
        },
      },
      include: { sender: { select: { id: true, name: true, avatarUrl: true, role: true } } },
    });

    const notification = await prisma.notification.create({
      data: {
        userId: course.mentorId,
        type: 'REVIEWER_REQUEST',
        title: 'Pengajuan Reviewer',
        message: `${reviewer.user.name ?? 'Seseorang'} mengajukan sebagai reviewer di course "${course.title}"`,
        data: { courseId, reviewerId: reviewer.id, messageId: message.id },
      },
    });

    emitToUser(course.mentorId, 'ReviewerRequestCreated', { notification, message, reviewer });
    return reviewer;
  },

  async approve(id: string, mentorId: string) {
    const reviewer = await prisma.courseReviewer.findUnique({
      where: { id },
      include: {
        course: true,
        user: { select: { id: true, name: true, email: true, avatarUrl: true } },
      },
    });
    if (!reviewer) throw { statusCode: 404, message: 'Pengajuan reviewer tidak ditemukan' };
    if (reviewer.course.mentorId !== mentorId) {
      throw { statusCode: 403, message: 'Hanya mentor course ini yang bisa menyetujui' };
    }

    const updated = await prisma.courseReviewer.update({
      where: { id },
      data: { status: 'APPROVED' },
      include: {
        user: { select: { id: true, name: true, avatarUrl: true } },
        course: { select: { id: true, title: true } },
      },
    });

    const notification = await prisma.notification.create({
      data: {
        userId: reviewer.userId,
        type: 'REVIEWER_REQUEST_UPDATED',
        title: 'Pengajuan Reviewer Disetujui',
        message: `Pengajuan Anda sebagai reviewer di course "${updated.course.title}" telah disetujui.`,
        data: { courseId: updated.courseId, reviewerId: updated.id },
      },
    });
    emitToUser(reviewer.userId, 'NotificationCreated', notification);
    emitToUser(reviewer.userId, 'ReviewerRequestUpdated', updated);

    // Tambahkan reviewer ke group chat course.
    const chatGroup = await prisma.chatGroup.findUnique({ where: { courseId: updated.courseId } });
    if (chatGroup) {
      await prisma.chatGroupMember.upsert({
        where: { groupId_userId: { groupId: chatGroup.id, userId: reviewer.userId } },
        create: { groupId: chatGroup.id, userId: reviewer.userId },
        update: {},
      });
    }

    if (reviewer.user.email) {
      await trySendTemplated({
        to: reviewer.user.email,
        subject: `Pengajuan reviewer disetujui — ${updated.course.title}`,
        heading: 'Pengajuan reviewer disetujui',
        greeting: `Halo ${reviewer.user.name ?? ''},`.trim(),
        body: `<p>Pengajuan Anda sebagai reviewer untuk course <strong>${updated.course.title}</strong> telah disetujui. Sekarang Anda bisa membantu review submission di course tersebut.</p>`,
      });
    }

    return updated;
  },

  async reject(id: string, mentorId: string) {
    const reviewer = await prisma.courseReviewer.findUnique({
      where: { id },
      include: {
        course: true,
        user: { select: { id: true, name: true, email: true, avatarUrl: true } },
      },
    });
    if (!reviewer) throw { statusCode: 404, message: 'Pengajuan reviewer tidak ditemukan' };
    if (reviewer.course.mentorId !== mentorId) {
      throw { statusCode: 403, message: 'Hanya mentor course ini yang bisa menolak' };
    }

    const updated = await prisma.courseReviewer.update({
      where: { id },
      data: { status: 'REJECTED' },
      include: {
        user: { select: { id: true, name: true, avatarUrl: true } },
        course: { select: { id: true, title: true } },
      },
    });

    const notification = await prisma.notification.create({
      data: {
        userId: reviewer.userId,
        type: 'REVIEWER_REQUEST_UPDATED',
        title: 'Pengajuan Reviewer Ditolak',
        message: `Mohon maaf, pengajuan Anda sebagai reviewer di course "${updated.course.title}" ditolak.`,
        data: { courseId: updated.courseId, reviewerId: updated.id },
      },
    });
    emitToUser(reviewer.userId, 'NotificationCreated', notification);
    emitToUser(reviewer.userId, 'ReviewerRequestUpdated', updated);

    if (reviewer.user.email) {
      await trySendTemplated({
        to: reviewer.user.email,
        subject: `Pengajuan reviewer belum disetujui — ${updated.course.title}`,
        heading: 'Pengajuan reviewer belum disetujui',
        greeting: `Halo ${reviewer.user.name ?? ''},`.trim(),
        body: `<p>Setelah ditinjau, pengajuan Anda sebagai reviewer untuk course <strong>${updated.course.title}</strong> belum bisa disetujui saat ini.</p>`,
      });
    }

    return updated;
  },

  async getCourseReviewers(courseId: string) {
    return prisma.courseReviewer.findMany({
      where: { courseId },
      include: {
        user: { select: { id: true, name: true, email: true, avatarUrl: true, role: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  },

  async remove(id: string, requesterId: string, reason: string) {
    const reviewer = await prisma.courseReviewer.findUnique({
      where: { id },
      include: {
        course: true,
        user: { select: { id: true, name: true, email: true, avatarUrl: true } },
      },
    });
    if (!reviewer) throw { statusCode: 404, message: 'Reviewer tidak ditemukan' };
    if (reviewer.course.mentorId !== requesterId) {
      throw { statusCode: 403, message: 'Hanya pemilik course yang dapat mengeluarkan reviewer' };
    }

    const updated = await prisma.courseReviewer.update({
      where: { id },
      data: { status: 'REMOVED' },
      include: {
        user: { select: { id: true, name: true, avatarUrl: true } },
        course: { select: { id: true, title: true } },
      },
    });

    const chatGroup = await prisma.chatGroup.findUnique({
      where: { courseId: reviewer.course.id },
    });
    if (chatGroup) {
      await prisma.chatGroupMember
        .delete({
          where: { groupId_userId: { groupId: chatGroup.id, userId: reviewer.userId } },
        })
        .catch(() => {});
    }

    const notification = await prisma.notification.create({
      data: {
        userId: reviewer.userId,
        type: 'REVIEWER_REMOVED',
        title: 'Anda Dikeluarkan sebagai Reviewer',
        message: `Anda telah dikeluarkan sebagai reviewer dari course "${reviewer.course.title}".${reason ? ` Alasan: ${reason}` : ''}`,
        data: { courseId: reviewer.course.id, reviewerId: id },
      },
    });
    emitToUser(reviewer.userId, 'NotificationCreated', notification);
    emitToUser(reviewer.userId, 'ReviewerRemoved', { courseId: reviewer.course.id, reason });

    if (reviewer.user.email) {
      await trySendTemplated({
        to: reviewer.user.email,
        subject: `Status reviewer dicabut — ${reviewer.course.title}`,
        heading: 'Status reviewer dicabut',
        greeting: `Halo ${reviewer.user.name ?? ''},`.trim(),
        body: `<p>Status Anda sebagai reviewer di course <strong>${reviewer.course.title}</strong> dicabut oleh mentor pemilik course.</p>${reason ? `<p><strong>Alasan:</strong> ${reason}</p>` : ''}`,
      });
    }

    return updated;
  },
};
