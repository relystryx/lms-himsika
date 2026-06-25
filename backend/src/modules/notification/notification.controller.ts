import { Request, Response, NextFunction } from 'express';
import { notificationService } from './notification.service.js';
import { sendSuccess } from '../../utils/apiResponse.js';

export const notificationController = {
  async getAll(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await notificationService.getAll(req.user!.id, req.query.unread === 'true');
      sendSuccess({ res, message: 'Daftar notifikasi', data });
    } catch (e) {
      next(e);
    }
  },

  async getUnreadCount(req: Request, res: Response, next: NextFunction) {
    try {
      const count = await notificationService.getUnreadCount(req.user!.id);
      sendSuccess({ res, message: 'Jumlah notifikasi belum dibaca', data: { count } });
    } catch (e) {
      next(e);
    }
  },

  async markRead(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await notificationService.markRead(String(req.params.id), req.user!.id);
      sendSuccess({ res, message: 'Notifikasi ditandai sudah dibaca', data });
    } catch (e) {
      next(e);
    }
  },

  async markAllRead(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await notificationService.markAllRead(req.user!.id);
      sendSuccess({ res, message: data.message });
    } catch (e) {
      next(e);
    }
  },

  async delete(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await notificationService.delete(String(req.params.id), req.user!.id);
      sendSuccess({ res, message: 'Notifikasi berhasil dihapus', data });
    } catch (e) {
      next(e);
    }
  },

  async deleteAll(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await notificationService.deleteAll(req.user!.id);
      sendSuccess({ res, message: data.message });
    } catch (e) {
      next(e);
    }
  },
};
