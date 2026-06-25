import prisma from '../../lib/prisma.js';
import { Prisma } from '../../generated/prisma/client.js';
import { emitToDM, emitToGroup } from '../../lib/socket.js';

const userPublicSelect = {
  id: true,
  name: true,
  email: true,
  avatarUrl: true,
  role: true,
} as const;

const messageInclude = {
  sender: { select: userPublicSelect },
  receiver: { select: userPublicSelect },
  attachments: true,
  readReceipts: true,
} as const;

interface Conversation {
  type: 'dm' | 'group';
  partner?: Record<string, unknown>;
  group?: Record<string, unknown>;
  lastMessage: { createdAt: Date | string } & Record<string, unknown>;
  unreadCount: number;
}

function dmRoomId(a: string, b: string) {
  return [a, b].sort().join(':');
}

// Filter: pesan yang belum di-"hapus untuk saya" oleh user terkait.
function notDeletedForUser(userId: string) {
  return {
    OR: [
      { deletedFor: { equals: Prisma.DbNull } },
      { NOT: { deletedFor: { array_contains: userId } } },
    ],
  };
}

export const messageService = {
  async getConversations(userId: string) {
    const privateMessages = await prisma.message.findMany({
      where: {
        groupId: null,
        OR: [{ senderId: userId }, { receiverId: userId }],
        AND: notDeletedForUser(userId),
      },
      include: {
        sender: { select: userPublicSelect },
        receiver: { select: userPublicSelect },
      },
      orderBy: { createdAt: 'desc' },
    });

    const convMap = new Map<string, Conversation>();
    for (const msg of privateMessages) {
      const partnerId = msg.senderId === userId ? msg.receiverId! : msg.senderId;
      if (!convMap.has(partnerId)) {
        convMap.set(partnerId, {
          type: 'dm',
          partner: (msg.senderId === userId ? msg.receiver : msg.sender) as Record<string, unknown>,
          lastMessage: msg as Conversation['lastMessage'],
          unreadCount: 0,
        });
      }
    }

    for (const [partnerId, conv] of convMap.entries()) {
      conv.unreadCount = await prisma.message.count({
        where: {
          groupId: null,
          senderId: partnerId,
          receiverId: userId,
          readReceipts: { none: { userId } },
        },
      });
    }

    const userGroups = await prisma.chatGroupMember.findMany({
      where: { userId },
      include: {
        group: {
          include: {
            messages: {
              where: notDeletedForUser(userId),
              orderBy: { createdAt: 'desc' },
              take: 1,
              include: { sender: { select: userPublicSelect } },
            },
          },
        },
      },
    });

    for (const member of userGroups) {
      const groupRaw = member.group as unknown as Record<string, unknown> & {
        messages: { createdAt: Date }[];
        createdAt: Date;
      };
      const messages = groupRaw.messages ?? [];
      const lastMessage =
        messages.length > 0
          ? messages[0]
          : { content: 'Belum ada pesan.', createdAt: groupRaw.createdAt };
      const unreadCount = await prisma.message.count({
        where: {
          groupId: member.groupId,
          senderId: { not: userId },
          readReceipts: { none: { userId } },
          createdAt: { gt: member.joinedAt },
        },
      });
      convMap.set(`group_${member.groupId}`, {
        type: 'group',
        group: groupRaw,
        lastMessage: lastMessage as Conversation['lastMessage'],
        unreadCount,
      });
    }

    return Array.from(convMap.values()).sort(
      (a, b) =>
        new Date(b.lastMessage.createdAt).getTime() - new Date(a.lastMessage.createdAt).getTime(),
    );
  },

  async getUnreadCount(userId: string) {
    // Pesan privat yang belum dibaca (selalu dikirim oleh partner).
    const dmUnread = await prisma.message.count({
      where: {
        groupId: null,
        receiverId: userId,
        readReceipts: { none: { userId } },
      },
    });

    // Pesan grup setelah user bergabung, dikirim oleh orang lain, belum dibaca.
    const memberships = await prisma.chatGroupMember.findMany({
      where: { userId },
      select: { groupId: true, joinedAt: true },
    });
    const groupCounts = await Promise.all(
      memberships.map((m) =>
        prisma.message.count({
          where: {
            groupId: m.groupId,
            senderId: { not: userId },
            readReceipts: { none: { userId } },
            createdAt: { gt: m.joinedAt },
          },
        }),
      ),
    );
    const groupUnread = groupCounts.reduce((sum, c) => sum + c, 0);

    return dmUnread + groupUnread;
  },

  async getPrivateMessages(userId: string, partnerId: string) {
    const unreadMessages = await prisma.message.findMany({
      where: {
        groupId: null,
        senderId: partnerId,
        receiverId: userId,
        readReceipts: { none: { userId } },
      },
    });
    if (unreadMessages.length > 0) {
      await prisma.messageReadReceipt.createMany({
        data: unreadMessages.map((m) => ({ messageId: m.id, userId })),
        skipDuplicates: true,
      });
    }

    return prisma.message.findMany({
      where: {
        groupId: null,
        OR: [
          { senderId: userId, receiverId: partnerId },
          { senderId: partnerId, receiverId: userId },
        ],
        AND: notDeletedForUser(userId),
      },
      include: {
        ...messageInclude,
        readReceipts: { where: { userId: partnerId } },
      },
      orderBy: { createdAt: 'asc' },
    });
  },

  async getGroupMessages(userId: string, groupId: string) {
    const member = await prisma.chatGroupMember.findUnique({
      where: { groupId_userId: { groupId, userId } },
    });
    if (!member) throw { statusCode: 403, message: 'Anda bukan anggota grup ini' };

    const unread = await prisma.message.findMany({
      where: {
        groupId,
        senderId: { not: userId },
        readReceipts: { none: { userId } },
        createdAt: { gt: member.joinedAt },
      },
    });
    if (unread.length > 0) {
      await prisma.messageReadReceipt.createMany({
        data: unread.map((m) => ({ messageId: m.id, userId })),
        skipDuplicates: true,
      });
    }

    return prisma.message.findMany({
      where: { groupId, ...notDeletedForUser(userId) },
      include: {
        sender: { select: userPublicSelect },
        attachments: true,
      },
      orderBy: { createdAt: 'asc' },
    });
  },

  async getGroupMembers(userId: string, groupId: string) {
    const member = await prisma.chatGroupMember.findUnique({
      where: { groupId_userId: { groupId, userId } },
    });
    if (!member) throw { statusCode: 403, message: 'Anda bukan anggota grup ini' };
    return prisma.chatGroupMember.findMany({
      where: { groupId },
      include: { user: { select: userPublicSelect } },
      orderBy: { joinedAt: 'asc' },
    });
  },

  async sendMessage(
    senderId: string,
    data: {
      receiverId?: string;
      groupId?: string;
      content?: string;
      type?: string;
      metadata?: Record<string, unknown> | null;
      attachments?: { url: string; type: string; filename: string }[];
    },
  ) {
    if (data.groupId) {
      const member = await prisma.chatGroupMember.findUnique({
        where: { groupId_userId: { groupId: data.groupId, userId: senderId } },
      });
      if (!member) throw { statusCode: 403, message: 'Anda bukan anggota grup ini' };

      const group = await prisma.chatGroup.findUnique({ where: { id: data.groupId } });
      if (!group) throw { statusCode: 404, message: 'Grup tidak ditemukan' };
    } else if (data.receiverId) {
      const receiver = await prisma.user.findUnique({ where: { id: data.receiverId } });
      if (!receiver) throw { statusCode: 404, message: 'Penerima tidak ditemukan' };
    } else {
      throw {
        statusCode: 400,
        message: 'Tujuan pesan tidak valid (butuh receiverId atau groupId)',
      };
    }

    const message = await prisma.message.create({
      data: {
        senderId,
        receiverId: data.receiverId ?? null,
        groupId: data.groupId ?? null,
        content: data.content ?? null,
        type: data.type ?? 'TEXT',
        metadata: data.metadata ? (data.metadata as Prisma.InputJsonValue) : undefined,
        attachments: { create: data.attachments ?? [] },
      },
      include: messageInclude,
    });

    if (data.groupId) {
      emitToGroup(data.groupId, 'message:new', message);
    } else if (data.receiverId) {
      emitToDM(dmRoomId(senderId, data.receiverId), 'message:new', message);
    }

    return message;
  },

  async updateMessage(messageId: string, userId: string, content: string) {
    const message = await prisma.message.findUnique({ where: { id: messageId } });
    if (!message) throw { statusCode: 404, message: 'Pesan tidak ditemukan' };
    if (message.senderId !== userId) {
      throw { statusCode: 403, message: 'Anda tidak memiliki akses mengedit pesan ini' };
    }
    if (message.type === 'IMAGE' || message.type === 'APPROVAL_REQUEST') {
      throw { statusCode: 400, message: 'Tipe pesan ini tidak dapat diedit' };
    }

    const updated = await prisma.message.update({
      where: { id: messageId },
      data: { content, isEdited: true, updatedAt: new Date() },
      include: messageInclude,
    });

    if (updated.groupId) {
      emitToGroup(updated.groupId, 'message:update', updated);
    } else if (updated.receiverId) {
      emitToDM(dmRoomId(updated.senderId, updated.receiverId), 'message:update', updated);
    }
    return updated;
  },

  async deleteMessage(messageId: string, userId: string, userRole: string) {
    const message = await prisma.message.findUnique({ where: { id: messageId } });
    if (!message) throw { statusCode: 404, message: 'Pesan tidak ditemukan' };

    let canDelete = message.senderId === userId;

    if (!canDelete) {
      const sender = await prisma.user.findUnique({ where: { id: message.senderId } });
      const isSenderStudent = sender?.role === 'STUDENT';
      const isStaff = userRole === 'ADMIN' || userRole === 'ROOT_ADMIN' || userRole === 'MENTOR';

      if (isSenderStudent) {
        if (isStaff) {
          canDelete = true;
        } else if (message.groupId) {
          const group = await prisma.chatGroup.findUnique({ where: { id: message.groupId } });
          if (group?.courseId) {
            const [contributor, reviewer] = await Promise.all([
              prisma.courseContributor.findUnique({
                where: { courseId_userId: { courseId: group.courseId, userId } },
              }),
              prisma.courseReviewer.findUnique({
                where: { courseId_userId: { courseId: group.courseId, userId } },
              }),
            ]);
            if (contributor || reviewer?.status === 'APPROVED') canDelete = true;
          }
        }
      }
    }

    if (!canDelete) {
      throw { statusCode: 403, message: 'Anda tidak memiliki akses menghapus pesan ini' };
    }

    await prisma.message.delete({ where: { id: messageId } });

    const eventData = {
      id: messageId,
      groupId: message.groupId,
      receiverId: message.receiverId,
      senderId: message.senderId,
    };
    if (message.groupId) {
      emitToGroup(message.groupId, 'message:delete', eventData);
    } else if (message.receiverId) {
      emitToDM(dmRoomId(message.senderId, message.receiverId), 'message:delete', eventData);
    }
    return eventData;
  },

  async clearChat(userId: string, data: { partnerId?: string; groupId?: string }) {
    let where: Prisma.MessageWhereInput | undefined;
    if (data.groupId) where = { groupId: data.groupId };
    else if (data.partnerId)
      where = {
        groupId: null,
        OR: [
          { senderId: userId, receiverId: data.partnerId },
          { senderId: data.partnerId, receiverId: userId },
        ],
      };

    if (!where) return { success: false };

    const messages = await prisma.message.findMany({ where });
    for (const msg of messages) {
      const deletedFor = (msg.deletedFor as string[] | null) ?? [];
      if (!deletedFor.includes(userId)) {
        deletedFor.push(userId);
        await prisma.message.update({
          where: { id: msg.id },
          data: { deletedFor },
        });
      }
    }
    return { success: true };
  },

  async handleApprovalAction(messageId: string, userId: string, action: 'APPROVE' | 'REJECT') {
    const message = await prisma.message.findUnique({ where: { id: messageId } });
    if (!message || message.type !== 'APPROVAL_REQUEST') {
      throw { statusCode: 404, message: 'Request tidak ditemukan atau tidak valid' };
    }
    if (message.receiverId !== userId) {
      throw {
        statusCode: 403,
        message: 'Hanya penerima request yang dapat memberikan keputusan',
      };
    }

    const metadata = (message.metadata as Record<string, unknown>) ?? {};
    if (metadata.status && metadata.status !== 'PENDING') {
      throw { statusCode: 400, message: 'Request ini sudah diproses' };
    }

    metadata.status = action === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    metadata.processedAt = new Date().toISOString();

    const updated = await prisma.message.update({
      where: { id: messageId },
      data: { metadata: metadata as Prisma.InputJsonValue, updatedAt: new Date() },
      include: messageInclude,
    });

    emitToDM(dmRoomId(message.senderId, message.receiverId!), 'message:update', updated);

    // Eksekusi konsekuensi bisnis berdasarkan requestType.
    if (metadata.requestType === 'Keluar Course' && metadata.enrollmentId) {
      const { enrollmentService } = await import('../enrollment/enrollment.service.js');
      try {
        if (action === 'APPROVE') {
          await enrollmentService.approveLeave(metadata.enrollmentId as string, userId);
        } else {
          await enrollmentService.rejectLeave(metadata.enrollmentId as string, userId);
        }
      } catch (e) {
        console.error('[message] gagal proses keluar course:', e);
      }
    } else if (metadata.requestType === 'Reviewer Course' && metadata.reviewerId) {
      const { reviewerService } = await import('../reviewer/reviewer.service.js');
      try {
        if (action === 'APPROVE') {
          await reviewerService.approve(metadata.reviewerId as string, userId);
        } else {
          await reviewerService.reject(metadata.reviewerId as string, userId);
        }
      } catch (e) {
        console.error('[message] gagal proses reviewer course:', e);
      }
    }

    // Catatan: notifikasi & email ke pengaju adalah tanggung jawab domain
    // service terkait (enrollmentService untuk "Keluar Course", reviewerService
    // untuk "Reviewer Course"). handleApprovalAction sengaja dijadikan router
    // murni agar tidak terjadi email/notifikasi ganda (T2-4).

    return updated;
  },

  async getUsers(currentUserId: string) {
    const [rootAdmins, others] = await Promise.all([
      prisma.user.findMany({
        where: { role: 'ROOT_ADMIN', id: { not: currentUserId }, status: 'ACTIVE' },
        select: userPublicSelect,
      }),
      prisma.user.findMany({
        where: { role: { not: 'ROOT_ADMIN' }, id: { not: currentUserId }, status: 'ACTIVE' },
        select: userPublicSelect,
        orderBy: { name: 'asc' },
      }),
    ]);
    return [...rootAdmins, ...others];
  },

  async searchUsers(query: string, currentUserId: string) {
    return prisma.user.findMany({
      where: {
        id: { not: currentUserId },
        status: 'ACTIVE',
        OR: [
          { name: { contains: query, mode: 'insensitive' } },
          { email: { contains: query, mode: 'insensitive' } },
        ],
      },
      select: userPublicSelect,
      orderBy: { name: 'asc' },
      take: 20,
    });
  },

  async getUserProfile(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        bio: true,
        avatarUrl: true,
        role: true,
        linkedinUrl: true,
        githubUrl: true,
        portfolioUrl: true,
      },
    });
    if (!user) throw { statusCode: 404, message: 'User tidak ditemukan' };
    return user;
  },
};
