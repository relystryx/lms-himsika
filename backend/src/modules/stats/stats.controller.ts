import { Request, Response, NextFunction } from 'express';
import { statsService } from './stats.service.js';
import { sendSuccess } from '../../utils/apiResponse.js';

export const statsController = {
  async getLanding(_req: Request, res: Response, next: NextFunction) {
    try {
      const data = await statsService.getLandingStats();
      sendSuccess({ res, message: 'Statistik landing berhasil diambil', data });
    } catch (error) {
      next(error);
    }
  },
};
