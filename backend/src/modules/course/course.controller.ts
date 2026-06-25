import { Request, Response, NextFunction } from 'express';
import { courseService } from './course.service.js';
import { sendError, sendSuccess } from '../../utils/apiResponse.js';

export const courseController = {
  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const thumbnailPath = req.file ? `/uploads/thumbnail/${req.file.filename}` : undefined;
      const course = await courseService.create(req.body, req.user!.id, thumbnailPath);
      sendSuccess({ res, statusCode: 201, message: 'Course berhasil dibuat', data: course });
    } catch (e) {
      next(e);
    }
  },

  async getAll(req: Request, res: Response, next: NextFunction) {
    try {
      const search = req.query.search as string | undefined;
      const status = req.query.status as string | undefined;
      const data = await courseService.getAll(req.user!.role, req.user!.id, search, status);
      sendSuccess({ res, message: 'Daftar course', data });
    } catch (e) {
      next(e);
    }
  },

  async getPendingCount(_req: Request, res: Response, next: NextFunction) {
    try {
      const count = await courseService.getPendingCount();
      sendSuccess({ res, message: 'Jumlah course pending/update', data: { count } });
    } catch (e) {
      next(e);
    }
  },

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const viewParam = req.query.view as string | undefined;
      let view: 'draft' | 'snapshot' | 'published' = 'draft';
      if (viewParam === 'snapshot' || viewParam === 'published') {
        view = viewParam;
      } else if (req.user!.role === 'STUDENT') {
        view = 'published';
      }
      const data = await courseService.getById(req.params.id as string, view);
      sendSuccess({ res, message: 'Detail course', data });
    } catch (e) {
      next(e);
    }
  },

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const thumbnailPath = req.file ? `/uploads/thumbnail/${req.file.filename}` : undefined;
      const data = await courseService.update(
        req.params.id as string,
        req.body,
        req.user!.id,
        req.user!.role,
        thumbnailPath,
      );
      sendSuccess({ res, message: 'Course berhasil diperbarui', data });
    } catch (e) {
      next(e);
    }
  },

  async delete(req: Request, res: Response, next: NextFunction) {
    try {
      await courseService.delete(req.params.id as string, req.user!.id, req.user!.role);
      sendSuccess({ res, message: 'Course berhasil dihapus' });
    } catch (e) {
      next(e);
    }
  },

  async updateStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await courseService.updateStatus(
        req.params.id as string,
        req.body.status,
        req.user!.id,
        req.user!.role,
      );
      sendSuccess({ res, message: 'Status course berhasil diperbarui', data });
    } catch (e) {
      next(e);
    }
  },

  async updateThumbnail(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.file) {
        sendError({ res, statusCode: 400, message: 'File thumbnail wajib diunggah' });
        return;
      }
      const data = await courseService.update(
        req.params.id as string,
        {},
        req.user!.id,
        req.user!.role,
        `/uploads/thumbnail/${req.file.filename}`,
      );
      sendSuccess({ res, message: 'Thumbnail berhasil diperbarui', data });
    } catch (e) {
      next(e);
    }
  },

  async requestPublish(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await courseService.requestPublish(req.params.id as string, req.user!.id);
      sendSuccess({ res, message: 'Course berhasil diajukan untuk publikasi', data });
    } catch (e) {
      next(e);
    }
  },

  async approvePublish(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await courseService.approvePublish(
        req.params.id as string,
        req.user!.id,
        req.body.message,
      );
      sendSuccess({ res, message: 'Course berhasil disetujui dan dipublikasikan', data });
    } catch (e) {
      next(e);
    }
  },

  async rejectPublish(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await courseService.rejectPublish(
        req.params.id as string,
        req.user!.id,
        req.body.reason,
      );
      sendSuccess({ res, message: 'Course ditolak', data });
    } catch (e) {
      next(e);
    }
  },

  async createModule(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await courseService.createModule(
        req.params.courseId as string,
        req.body,
        req.user!.id,
        req.user!.role,
      );
      sendSuccess({ res, statusCode: 201, message: 'Module berhasil dibuat', data });
    } catch (e) {
      next(e);
    }
  },

  async updateModule(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await courseService.updateModule(
        req.params.courseId as string,
        req.params.moduleId as string,
        req.body,
        req.user!.id,
        req.user!.role,
      );
      sendSuccess({ res, message: 'Module berhasil diperbarui', data });
    } catch (e) {
      next(e);
    }
  },

  async deleteModule(req: Request, res: Response, next: NextFunction) {
    try {
      await courseService.deleteModule(
        req.params.courseId as string,
        req.params.moduleId as string,
        req.user!.id,
        req.user!.role,
      );
      sendSuccess({ res, message: 'Module berhasil dihapus' });
    } catch (e) {
      next(e);
    }
  },

  async createLesson(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await courseService.createLesson(
        req.params.courseId as string,
        req.params.moduleId as string,
        req.body,
        req.user!.id,
        req.user!.role,
      );
      sendSuccess({ res, statusCode: 201, message: 'Lesson berhasil dibuat', data });
    } catch (e) {
      next(e);
    }
  },

  async getLessonById(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await courseService.getLessonById(req.params.lessonId as string);
      sendSuccess({ res, message: 'Detail lesson', data });
    } catch (e) {
      next(e);
    }
  },

  async getLessonFlat(req: Request, res: Response, next: NextFunction) {
    try {
      let view = req.query.view as 'draft' | 'snapshot' | 'published' | undefined;
      if (!view && req.user!.role === 'STUDENT') view = 'published';
      const data = await courseService.getLessonFlat(
        req.params.courseId as string,
        req.params.lessonId as string,
        view,
      );
      sendSuccess({ res, message: 'Detail lesson', data });
    } catch (e) {
      next(e);
    }
  },

  async updateLesson(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await courseService.updateLesson(
        req.params.courseId as string,
        req.params.moduleId as string,
        req.params.lessonId as string,
        req.body,
        req.user!.id,
        req.user!.role,
      );
      sendSuccess({ res, message: 'Lesson berhasil diperbarui', data });
    } catch (e) {
      next(e);
    }
  },

  async deleteLesson(req: Request, res: Response, next: NextFunction) {
    try {
      await courseService.deleteLesson(
        req.params.courseId as string,
        req.params.moduleId as string,
        req.params.lessonId as string,
        req.user!.id,
        req.user!.role,
      );
      sendSuccess({ res, message: 'Lesson berhasil dihapus' });
    } catch (e) {
      next(e);
    }
  },

  async startQuiz(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await courseService.startQuiz(
        req.params.courseId as string,
        req.params.lessonId as string,
        req.user!.id,
      );
      sendSuccess({ res, statusCode: 201, message: 'Quiz dimulai', data });
    } catch (e) {
      next(e);
    }
  },

  async submitQuiz(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await courseService.submitQuiz(
        req.params.courseId as string,
        req.params.lessonId as string,
        req.params.attemptId as string,
        req.body.answers,
        req.user!.id,
      );
      sendSuccess({ res, message: 'Quiz berhasil dikirim', data });
    } catch (e) {
      next(e);
    }
  },

  async getQuizAttempts(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await courseService.getQuizAttempts(
        req.params.courseId as string,
        req.params.lessonId as string,
        req.user!.id,
      );
      sendSuccess({ res, message: 'Riwayat attempt quiz', data });
    } catch (e) {
      next(e);
    }
  },

  async getQuizAttemptDetail(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await courseService.getQuizAttemptDetail(
        req.params.attemptId as string,
        req.user!.id,
      );
      sendSuccess({ res, message: 'Detail attempt quiz', data });
    } catch (e) {
      next(e);
    }
  },
};
