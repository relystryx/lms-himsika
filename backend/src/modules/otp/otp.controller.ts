import { Request, Response, NextFunction } from 'express';
import { otpService } from './otp.service.js';
import { sendSuccess } from '../../utils/apiResponse.js';

export const otpController = {
  async sendOtp(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await otpService.sendOtp(req.user!.id, req.body.type ?? 'PASSWORD_CHANGE');
      sendSuccess({ res, message: data.message, data });
    } catch (e) {
      next(e);
    }
  },

  async verifyOtp(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await otpService.verifyOtp(
        req.user!.id,
        req.body.code,
        req.body.type ?? 'PASSWORD_CHANGE',
      );
      sendSuccess({ res, message: 'Kode OTP valid', data });
    } catch (e) {
      next(e);
    }
  },
};
