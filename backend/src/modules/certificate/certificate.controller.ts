import { Request, Response, NextFunction } from 'express';
import { certificateService } from './certificate.service.js';
import { sendSuccess } from '../../utils/apiResponse.js';

export const certificateController = {
  async checkAndGenerate(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await certificateService.checkAndGenerate(
        req.user!.id,
        String(req.params.courseId),
      );
      sendSuccess({ res, statusCode: 201, message: 'Sertifikat berhasil digenerate', data });
    } catch (e) {
      next(e);
    }
  },

  async getMyCertificates(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await certificateService.getMyCertificates(req.user!.id);
      sendSuccess({ res, message: 'Daftar sertifikat', data });
    } catch (e) {
      next(e);
    }
  },

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await certificateService.getById(
        String(req.params.id),
        req.user!.id,
        req.user!.role,
      );
      sendSuccess({ res, message: 'Detail sertifikat', data });
    } catch (e) {
      next(e);
    }
  },

  async getAllForAdmin(req: Request, res: Response, next: NextFunction) {
    try {
      const status = req.query.status as string | undefined;
      const data = await certificateService.getAllForAdmin(status);
      sendSuccess({ res, message: 'Daftar sertifikat (admin)', data });
    } catch (e) {
      next(e);
    }
  },

  async getPendingCount(_req: Request, res: Response, next: NextFunction) {
    try {
      const count = await certificateService.getPendingCount();
      sendSuccess({ res, message: 'Jumlah sertifikat pending', data: { count } });
    } catch (e) {
      next(e);
    }
  },

  async updateStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const fileUrl = req.file ? `/uploads/certificate/${req.file.filename}` : undefined;
      const data = await certificateService.updateStatus(String(req.params.id), {
        status: req.body.status,
        fileUrl: fileUrl ?? req.body.fileUrl,
        adminNote: req.body.adminNote,
      });
      sendSuccess({ res, message: 'Status sertifikat berhasil diperbarui', data });
    } catch (e) {
      next(e);
    }
  },
};
