import { Request, Response, NextFunction } from 'express';
import { authService } from './auth.service.js';
import { sendSuccess } from '../../utils/apiResponse.js';

export const authController = {
  async login(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.login(req.body);
      sendSuccess({ res, message: 'Login berhasil', data: result });
    } catch (error) {
      next(error);
    }
  },

  async register(req: Request, res: Response, next: NextFunction) {
    try {
      const user = await authService.register(req.body);
      sendSuccess({ res, statusCode: 201, message: 'Akun berhasil didaftarkan', data: user });
    } catch (error) {
      next(error);
    }
  },

  async activate(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.activate(req.body);
      sendSuccess({ res, statusCode: 201, message: 'Akun berhasil diaktivasi', data: result });
    } catch (error) {
      next(error);
    }
  },

  async changePassword(req: Request, res: Response, next: NextFunction) {
    try {
      const { oldPassword, newPassword, otpCode } = req.body;
      const result = await authService.changePassword(
        req.user!.id,
        oldPassword,
        newPassword,
        otpCode,
      );
      sendSuccess({ res, message: result.message, data: result });
    } catch (error) {
      next(error);
    }
  },

  async setPassword(req: Request, res: Response, next: NextFunction) {
    try {
      const { newPassword, otpCode } = req.body;
      const result = await authService.setPassword(req.user!.id, newPassword, otpCode);
      sendSuccess({ res, message: result.message, data: result });
    } catch (error) {
      next(error);
    }
  },

  async forgotPassword(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.forgotPassword(req.body.email);
      sendSuccess({ res, message: result.message });
    } catch (error) {
      next(error);
    }
  },

  async verifyResetOtp(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.verifyResetOtp(req.body.email, req.body.otpCode);
      sendSuccess({ res, message: 'Kode OTP valid', data: result });
    } catch (error) {
      next(error);
    }
  },

  async resetPassword(req: Request, res: Response, next: NextFunction) {
    try {
      const { email, otpCode, newPassword } = req.body;
      const result = await authService.resetPassword(email, otpCode, newPassword);
      sendSuccess({ res, message: result.message, data: result });
    } catch (error) {
      next(error);
    }
  },

  async getMe(req: Request, res: Response, next: NextFunction) {
    try {
      const user = await authService.getMe(req.user!.id);
      sendSuccess({ res, message: 'Data user berhasil diambil', data: user });
    } catch (error) {
      next(error);
    }
  },

  async requestOtp(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.requestOtp(req.user!.id, req.body.type ?? 'PASSWORD_CHANGE');
      sendSuccess({ res, message: result.message });
    } catch (error) {
      next(error);
    }
  },

  async googleLogin(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.googleLogin(req.body);
      sendSuccess({ res, message: 'Login dengan Google berhasil', data: result });
    } catch (error) {
      next(error);
    }
  },

  async googleRegister(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.googleRegister(req.body);
      sendSuccess({
        res,
        statusCode: 201,
        message: 'Pendaftaran Google berhasil. Lengkapi password di pengaturan akun.',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  },
};
