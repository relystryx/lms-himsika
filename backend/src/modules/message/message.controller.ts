import { Request, Response, NextFunction } from 'express';
import { messageService } from './message.service.js';
import { sendSuccess } from '../../utils/apiResponse.js';

export const messageController = {
  async getConversations(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await messageService.getConversations(req.user!.id);
      sendSuccess({ res, message: 'Daftar percakapan', data });
    } catch (e) {
      next(e);
    }
  },

  async getUnreadCount(req: Request, res: Response, next: NextFunction) {
    try {
      const count = await messageService.getUnreadCount(req.user!.id);
      sendSuccess({ res, message: 'Jumlah pesan belum dibaca', data: { count } });
    } catch (e) {
      next(e);
    }
  },

  async getPrivateMessages(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await messageService.getPrivateMessages(
        req.user!.id,
        String(req.params.partnerId),
      );
      sendSuccess({ res, message: 'Pesan private', data });
    } catch (e) {
      next(e);
    }
  },

  async getGroupMessages(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await messageService.getGroupMessages(req.user!.id, String(req.params.groupId));
      sendSuccess({ res, message: 'Pesan grup', data });
    } catch (e) {
      next(e);
    }
  },

  async getGroupMembers(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await messageService.getGroupMembers(req.user!.id, String(req.params.groupId));
      sendSuccess({ res, message: 'Anggota grup', data });
    } catch (e) {
      next(e);
    }
  },

  async sendMessage(req: Request, res: Response, next: NextFunction) {
    try {
      const { receiverId, groupId, content, type, metadata } = req.body;
      const attachments: { url: string; type: string; filename: string }[] = [];
      if (Array.isArray(req.files)) {
        for (const file of req.files as Express.Multer.File[]) {
          attachments.push({
            url: `/uploads/chat/${file.filename}`,
            type: file.mimetype.startsWith('image/') ? 'image' : 'file',
            filename: file.originalname,
          });
        }
      }

      let parsedMetadata: Record<string, unknown> | null = null;
      if (metadata) {
        try {
          parsedMetadata = typeof metadata === 'string' ? JSON.parse(metadata) : metadata;
        } catch {
          parsedMetadata = null;
        }
      }

      const data = await messageService.sendMessage(req.user!.id, {
        receiverId,
        groupId,
        content,
        type,
        metadata: parsedMetadata,
        attachments,
      });

      sendSuccess({ res, statusCode: 201, message: 'Pesan terkirim', data });
    } catch (e) {
      next(e);
    }
  },

  async updateMessage(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await messageService.updateMessage(
        String(req.params.id),
        req.user!.id,
        req.body.content,
      );
      sendSuccess({ res, message: 'Pesan diperbarui', data });
    } catch (e) {
      next(e);
    }
  },

  async deleteMessage(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await messageService.deleteMessage(
        String(req.params.id),
        req.user!.id,
        req.user!.role,
      );
      sendSuccess({ res, message: 'Pesan dihapus', data });
    } catch (e) {
      next(e);
    }
  },

  async clearChat(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await messageService.clearChat(req.user!.id, req.body);
      sendSuccess({ res, message: 'Obrolan dibersihkan', data });
    } catch (e) {
      next(e);
    }
  },

  async handleApprovalAction(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await messageService.handleApprovalAction(
        String(req.params.id),
        req.user!.id,
        req.body.action,
      );
      sendSuccess({ res, message: 'Request diproses', data });
    } catch (e) {
      next(e);
    }
  },

  async getUsers(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await messageService.getUsers(req.user!.id);
      sendSuccess({ res, message: 'Daftar user', data });
    } catch (e) {
      next(e);
    }
  },

  async searchUsers(req: Request, res: Response, next: NextFunction) {
    try {
      const query = String(req.query.q ?? '');
      const data = await messageService.searchUsers(query, req.user!.id);
      sendSuccess({ res, message: 'Hasil pencarian', data });
    } catch (e) {
      next(e);
    }
  },

  async getUserProfile(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await messageService.getUserProfile(String(req.params.userId));
      sendSuccess({ res, message: 'Profil user', data });
    } catch (e) {
      next(e);
    }
  },
};
