import { Request, Response, NextFunction } from 'express';
import { reviewerService } from './reviewer.service.js';
import { sendSuccess } from '../../utils/apiResponse.js';

export const reviewerController = {
  async apply(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await reviewerService.apply(
        String(req.params.courseId),
        req.user!.id,
        req.body.reason,
      );
      sendSuccess({ res, statusCode: 201, message: 'Pengajuan reviewer berhasil dikirim', data });
    } catch (e) {
      next(e);
    }
  },

  async approve(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await reviewerService.approve(String(req.params.id), req.user!.id);
      sendSuccess({ res, message: 'Reviewer disetujui', data });
    } catch (e) {
      next(e);
    }
  },

  async reject(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await reviewerService.reject(String(req.params.id), req.user!.id);
      sendSuccess({ res, message: 'Reviewer ditolak', data });
    } catch (e) {
      next(e);
    }
  },

  async getCourseReviewers(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await reviewerService.getCourseReviewers(String(req.params.courseId));
      sendSuccess({ res, message: 'Daftar reviewer', data });
    } catch (e) {
      next(e);
    }
  },

  async remove(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await reviewerService.remove(
        String(req.params.id),
        req.user!.id,
        String(req.body.reason ?? ''),
      );
      sendSuccess({ res, message: 'Reviewer berhasil dikeluarkan', data });
    } catch (e) {
      next(e);
    }
  },
};
