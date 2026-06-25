import { Request, Response, NextFunction } from 'express';
import { enrollmentService } from './enrollment.service.js';
import { sendSuccess } from '../../utils/apiResponse.js';

export const enrollmentController = {
  async enroll(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await enrollmentService.enroll(req.user!.id, req.body.courseId);
      sendSuccess({ res, statusCode: 201, message: 'Berhasil mendaftar ke course', data });
    } catch (e) {
      next(e);
    }
  },

  async requestLeave(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await enrollmentService.requestLeave(
        req.user!.id,
        String(req.params.courseId),
        req.body,
      );
      sendSuccess({ res, message: 'Pengajuan keluar course berhasil dikirim', data });
    } catch (e) {
      next(e);
    }
  },

  async approveLeave(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await enrollmentService.approveLeave(
        String(req.params.enrollmentId),
        req.user!.id,
      );
      sendSuccess({ res, message: 'Pengajuan keluar disetujui', data });
    } catch (e) {
      next(e);
    }
  },

  async rejectLeave(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await enrollmentService.rejectLeave(
        String(req.params.enrollmentId),
        req.user!.id,
      );
      sendSuccess({ res, message: 'Pengajuan keluar ditolak', data });
    } catch (e) {
      next(e);
    }
  },

  async getMyEnrollments(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await enrollmentService.getMyEnrollments(req.user!.id);
      sendSuccess({ res, message: 'Daftar enrollment', data });
    } catch (e) {
      next(e);
    }
  },

  async getCourseParticipants(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await enrollmentService.getCourseParticipants(String(req.params.courseId));
      sendSuccess({ res, message: 'Daftar peserta course', data });
    } catch (e) {
      next(e);
    }
  },

  async getLeaveRequests(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await enrollmentService.getLeaveRequests(String(req.params.courseId));
      sendSuccess({ res, message: 'Daftar pengajuan keluar', data });
    } catch (e) {
      next(e);
    }
  },
};
