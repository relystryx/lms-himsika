import { Request, Response, NextFunction } from 'express';
import { progressService } from './progress.service.js';
import { sendSuccess } from '../../utils/apiResponse.js';

export const progressController = {
  async markComplete(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await progressService.markComplete(req.user!.id, req.body.lessonId);
      sendSuccess({ res, statusCode: 201, message: 'Lesson ditandai selesai', data });
    } catch (e) {
      next(e);
    }
  },

  async getCourseProgress(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await progressService.getCourseProgress(
        req.user!.id,
        String(req.params.courseId),
      );
      sendSuccess({ res, message: 'Progress course', data });
    } catch (e) {
      next(e);
    }
  },

  async getUserCourseProgress(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await progressService.getCourseProgress(
        String(req.params.userId),
        String(req.params.courseId),
      );
      sendSuccess({ res, message: 'Progress user di course', data });
    } catch (e) {
      next(e);
    }
  },
};
