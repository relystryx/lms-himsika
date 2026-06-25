import { Request, Response, NextFunction } from 'express';
import { submissionService } from './submission.service.js';
import { sendSuccess } from '../../utils/apiResponse.js';

export const submissionController = {
  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const fileUrl = req.file ? `/uploads/submission/${req.file.filename}` : undefined;
      const data = await submissionService.create(req.user!.id, {
        lessonId: req.body.lessonId,
        fileUrl,
      });
      sendSuccess({ res, statusCode: 201, message: 'Submission berhasil dikirim', data });
    } catch (e) {
      next(e);
    }
  },

  async getMentorInbox(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await submissionService.getMentorInbox(req.user!.id);
      sendSuccess({ res, message: 'Inbox submission', data });
    } catch (e) {
      next(e);
    }
  },

  async getPendingCount(req: Request, res: Response, next: NextFunction) {
    try {
      const count = await submissionService.getPendingCount(req.user!.id);
      sendSuccess({ res, message: 'Jumlah submission pending', data: { count } });
    } catch (e) {
      next(e);
    }
  },

  async getCourseSubmissions(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await submissionService.getCourseSubmissions(String(req.params.courseId));
      sendSuccess({ res, message: 'Daftar submission course', data });
    } catch (e) {
      next(e);
    }
  },

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await submissionService.getById(
        String(req.params.id),
        req.user!.id,
        req.user!.role,
      );
      sendSuccess({ res, message: 'Detail submission', data });
    } catch (e) {
      next(e);
    }
  },

  async claim(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await submissionService.claim(
        String(req.params.id),
        req.user!.id,
        req.user!.role,
      );
      sendSuccess({ res, message: 'Submission berhasil diklaim', data });
    } catch (e) {
      next(e);
    }
  },

  async review(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await submissionService.review(
        String(req.params.id),
        req.body,
        req.user!.id,
        req.user!.role,
      );
      sendSuccess({ res, message: 'Submission berhasil direview', data });
    } catch (e) {
      next(e);
    }
  },

  async resubmit(req: Request, res: Response, next: NextFunction) {
    try {
      const fileUrl = req.file ? `/uploads/submission/${req.file.filename}` : undefined;
      if (!fileUrl) throw { statusCode: 400, message: 'File wajib diunggah' };
      const data = await submissionService.resubmit(req.user!.id, req.body.lessonId, fileUrl);
      sendSuccess({ res, message: 'Submission berhasil disubmit ulang', data });
    } catch (e) {
      next(e);
    }
  },

  async getHistory(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await submissionService.getHistory(req.user!.id, String(req.params.lessonId));
      sendSuccess({ res, message: 'Riwayat submission', data });
    } catch (e) {
      next(e);
    }
  },
};
