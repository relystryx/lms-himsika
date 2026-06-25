import prisma from '../../lib/prisma.js';

export const notificationService = {
  async getAll(userId: string, unreadOnly = false) {
    const where: Record<string, unknown> = { userId };
    if (unreadOnly) where.read = false;
    return prisma.notification.findMany({
      where,
      orderBy: [{ read: 'asc' }, { createdAt: 'desc' }],
      take: 50,
    });
  },

  async getUnreadCount(userId: string) {
    return prisma.notification.count({ where: { userId, read: false } });
  },

  async markRead(id: string, userId: string) {
    const notif = await prisma.notification.findUnique({ where: { id } });
    if (!notif) throw { statusCode: 404, message: 'Notifikasi tidak ditemukan' };
    if (notif.userId !== userId) throw { statusCode: 403, message: 'Tidak diizinkan' };
    return prisma.notification.update({ where: { id }, data: { read: true } });
  },

  async markAllRead(userId: string) {
    await prisma.notification.updateMany({
      where: { userId, read: false },
      data: { read: true },
    });
    return { message: 'Semua notifikasi ditandai sudah dibaca' };
  },

  async delete(id: string, userId: string) {
    const notif = await prisma.notification.findUnique({ where: { id } });
    if (!notif) throw { statusCode: 404, message: 'Notifikasi tidak ditemukan' };
    if (notif.userId !== userId) throw { statusCode: 403, message: 'Tidak diizinkan' };
    await prisma.notification.delete({ where: { id } });
    return { id };
  },

  async deleteAll(userId: string) {
    await prisma.notification.deleteMany({ where: { userId } });
    return { message: 'Semua notifikasi dihapus' };
  },

  async create(data: {
    userId: string;
    type: string;
    title: string;
    message: string;
    data?: Record<string, unknown>;
  }) {
    return prisma.notification.create({
      data: {
        userId: data.userId,
        type: data.type,
        title: data.title,
        message: data.message,
        data: data.data ? (data.data as object) : undefined,
      },
    });
  },
};
