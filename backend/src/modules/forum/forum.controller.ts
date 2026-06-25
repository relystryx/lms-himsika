import { Request, Response, NextFunction } from 'express';
import { forumService } from './forum.service.js';
import { sendSuccess } from '../../utils/apiResponse.js';

export const forumController = {
  async getMessages(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await forumService.getMessages(
        req.params.courseId as string,
        req.user!.id,
        req.user!.role,
      );
      sendSuccess({ res, message: 'Daftar pesan forum', data });
    } catch (e) {
      next(e);
    }
  },

  async getMyThreads(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await forumService.getMyThreads(req.user!.id);
      sendSuccess({ res, message: 'Thread saya', data });
    } catch (e) {
      next(e);
    }
  },

  async getAllThreads(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await forumService.getAllThreads(req.user!.role, req.user!.id);
      sendSuccess({ res, message: 'Daftar thread', data });
    } catch (e) {
      next(e);
    }
  },

  async getThread(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await forumService.getThread(req.params.threadId as string);
      sendSuccess({ res, message: 'Detail thread', data });
    } catch (e) {
      next(e);
    }
  },

  async replyToThread(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await forumService.replyToThread(
        req.params.threadId as string,
        req.user!.id,
        req.user!.role,
        req.body.content,
      );
      sendSuccess({ res, statusCode: 201, message: 'Balasan berhasil dikirim', data });
    } catch (e) {
      next(e);
    }
  },

  async sendMessage(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await forumService.sendMessage(
        req.params.courseId as string,
        req.user!.id,
        req.user!.role,
        req.body,
      );
      sendSuccess({ res, statusCode: 201, message: 'Pesan berhasil dikirim', data });
    } catch (e) {
      next(e);
    }
  },

  async updateMessage(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await forumService.updateMessage(
        req.params.messageId as string,
        req.user!.id,
        req.body.content,
      );
      sendSuccess({ res, message: 'Pesan berhasil diubah', data });
    } catch (e) {
      next(e);
    }
  },

  async deleteMessage(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await forumService.deleteMessage(
        req.params.messageId as string,
        req.user!.id,
        req.user!.role,
      );
      sendSuccess({ res, message: 'Pesan berhasil dihapus', data });
    } catch (e) {
      next(e);
    }
  },
};
