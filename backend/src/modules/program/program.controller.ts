import { Request, Response, NextFunction } from 'express';
import { programService } from './program.service.js';
import { sendSuccess } from '../../utils/apiResponse.js';

export const programController = {
  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const thumbnailPath = req.file ? `/uploads/program/${req.file.filename}` : undefined;
      const data = await programService.create({ ...req.body, thumbnail: thumbnailPath });
      sendSuccess({ res, statusCode: 201, message: 'Program berhasil dibuat', data });
    } catch (e) {
      next(e);
    }
  },

  async getAll(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await programService.getAll(req.query.status as string | undefined);
      sendSuccess({ res, message: 'Daftar program', data });
    } catch (e) {
      next(e);
    }
  },

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await programService.getById(String(req.params.id));
      sendSuccess({ res, message: 'Detail program', data });
    } catch (e) {
      next(e);
    }
  },

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const updatePayload: Record<string, unknown> = { ...req.body };
      if (req.file) updatePayload.thumbnail = `/uploads/program/${req.file.filename}`;
      const data = await programService.update(String(req.params.id), updatePayload);
      sendSuccess({ res, message: 'Program berhasil diperbarui', data });
    } catch (e) {
      next(e);
    }
  },

  async delete(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await programService.delete(String(req.params.id));
      sendSuccess({ res, message: 'Program berhasil dihapus', data });
    } catch (e) {
      next(e);
    }
  },
};
