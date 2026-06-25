import prisma from '../../lib/prisma.js';
import { emitToCourse, emitToThread } from '../../lib/socket.js';

function isMentorOrAdmin(role: string) {
  return role === 'ADMIN' || role === 'ROOT_ADMIN' || role === 'MENTOR';
}

/**
 * Pastikan pengguna berhak memposting di forum sebuah course. Admin/root admin
 * bebas; selain itu harus pemilik course, contributor, approved reviewer, atau
 * student yang masih ENROLLED. Mengembalikan 404 bila course tidak ada dan 403
 * bila tidak punya keterkaitan dengan course (menutup celah forum tanpa gate).
 */
async function assertCourseForumAccess(courseId: string, userId: string, userRole: string) {
  if (userRole === 'ADMIN' || userRole === 'ROOT_ADMIN') {
    const course = await prisma.course.findUnique({
      where: { id: courseId },
      select: { id: true },
    });
    if (!course) throw { statusCode: 404, message: 'Course tidak ditemukan' };
    return;
  }

  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: { id: true, mentorId: true },
  });
  if (!course) throw { statusCode: 404, message: 'Course tidak ditemukan' };
  if (course.mentorId === userId) return;

  const [enrollment, contributor, reviewer] = await Promise.all([
    prisma.enrollment.findUnique({ where: { userId_courseId: { userId, courseId } } }),
    prisma.courseContributor.findUnique({ where: { courseId_userId: { courseId, userId } } }),
    prisma.courseReviewer.findUnique({ where: { courseId_userId: { courseId, userId } } }),
  ]);
  if (enrollment && enrollment.status === 'ENROLLED') return;
  if (contributor) return;
  if (reviewer && reviewer.status === 'APPROVED') return;

  throw { statusCode: 403, message: 'Anda tidak memiliki akses ke forum course ini' };
}

export const forumService = {
  async getMessages(courseId: string, userId: string, userRole: string) {
    const conditions: Record<string, unknown>[] = [{ courseId, parentId: null, isPrivate: false }];
    if (isMentorOrAdmin(userRole)) {
      conditions.push({ courseId, parentId: null, isPrivate: true });
    } else {
      conditions.push({ courseId, parentId: null, userId, isPrivate: true });
    }

    return prisma.forumMessage.findMany({
      where: { OR: conditions },
      include: {
        user: { select: { id: true, name: true, avatarUrl: true, role: true, email: true } },
        replies: {
          include: { user: { select: { id: true, name: true, avatarUrl: true, role: true } } },
          orderBy: { createdAt: 'asc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  },

  async getMyThreads(userId: string) {
    return prisma.forumMessage.findMany({
      where: { userId, isPrivate: true, threadType: { not: null }, parentId: null },
      include: {
        user: { select: { id: true, name: true, avatarUrl: true, role: true, email: true } },
        course: { select: { id: true, title: true, mentorId: true } },
        replies: {
          include: { user: { select: { id: true, name: true, avatarUrl: true, role: true } } },
          orderBy: { createdAt: 'asc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  },

  async getAllThreads(userRole: string, userId: string) {
    if (!isMentorOrAdmin(userRole)) {
      throw { statusCode: 403, message: 'Hanya mentor/admin yang bisa melihat semua thread' };
    }
    const where: Record<string, unknown> = {
      isPrivate: true,
      threadType: { not: null },
      parentId: null,
    };
    if (userRole === 'MENTOR') {
      where.course = { mentorId: userId };
    }

    return prisma.forumMessage.findMany({
      where,
      include: {
        user: { select: { id: true, name: true, avatarUrl: true, role: true, email: true } },
        course: { select: { id: true, title: true, mentorId: true } },
        replies: {
          include: { user: { select: { id: true, name: true, avatarUrl: true, role: true } } },
          orderBy: { createdAt: 'asc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  },

  async getThread(threadId: string) {
    const thread = await prisma.forumMessage.findUnique({
      where: { id: threadId },
      include: {
        user: { select: { id: true, name: true, avatarUrl: true, role: true, email: true } },
        course: { select: { id: true, title: true, mentorId: true } },
        replies: {
          include: { user: { select: { id: true, name: true, avatarUrl: true, role: true } } },
          orderBy: { createdAt: 'asc' },
        },
      },
    });
    if (!thread) throw { statusCode: 404, message: 'Thread tidak ditemukan' };
    return thread;
  },

  async replyToThread(threadId: string, userId: string, userRole: string, content: string) {
    const thread = await prisma.forumMessage.findUnique({ where: { id: threadId } });
    if (!thread) throw { statusCode: 404, message: 'Thread tidak ditemukan' };

    await assertCourseForumAccess(thread.courseId, userId, userRole);

    const reply = await prisma.forumMessage.create({
      data: {
        courseId: thread.courseId,
        userId,
        content,
        isPrivate: thread.isPrivate,
        parentId: threadId,
      },
      include: {
        user: { select: { id: true, name: true, avatarUrl: true, role: true } },
      },
    });

    emitToThread(threadId, 'MessageSent', { threadId, message: reply });
    return reply;
  },

  async sendMessage(
    courseId: string,
    userId: string,
    userRole: string,
    data: { content: string; isPrivate?: boolean; parentId?: string },
  ) {
    await assertCourseForumAccess(courseId, userId, userRole);

    const message = await prisma.forumMessage.create({
      data: {
        courseId,
        userId,
        content: data.content,
        isPrivate: data.isPrivate ?? false,
        parentId: data.parentId ?? null,
      },
      include: {
        user: { select: { id: true, name: true, avatarUrl: true, role: true } },
      },
    });

    if (!data.isPrivate) {
      emitToCourse(courseId, 'MessageSent', { courseId, message });
    }
    return message;
  },

  async updateMessage(messageId: string, userId: string, content: string) {
    const message = await prisma.forumMessage.findUnique({ where: { id: messageId } });
    if (!message) throw { statusCode: 404, message: 'Pesan tidak ditemukan' };
    if (message.userId !== userId) {
      throw { statusCode: 403, message: 'Anda hanya bisa mengedit pesan sendiri' };
    }
    return prisma.forumMessage.update({
      where: { id: messageId },
      data: { content },
      include: { user: { select: { id: true, name: true, avatarUrl: true, role: true } } },
    });
  },

  async deleteMessage(messageId: string, userId: string, userRole: string) {
    const message = await prisma.forumMessage.findUnique({ where: { id: messageId } });
    if (!message) throw { statusCode: 404, message: 'Pesan tidak ditemukan' };
    const canDelete = message.userId === userId || isMentorOrAdmin(userRole);
    if (!canDelete) {
      throw { statusCode: 403, message: 'Anda tidak memiliki akses untuk menghapus pesan ini' };
    }
    await prisma.forumMessage.delete({ where: { id: messageId } });
    return { id: messageId };
  },
};
