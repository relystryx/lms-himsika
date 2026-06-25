import { Router } from 'express';
import { z } from 'zod';
import { authController } from './auth.controller.js';
import { authenticate } from '../../middlewares/auth.js';
import { authorizeAdmin } from '../../middlewares/roleGuard.js';
import { validate } from '../../middlewares/validate.js';
import {
  loginSchema,
  registerSchema,
  activateSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  verifyResetOtpSchema,
  resetPasswordSchema,
  googleAuthSchema,
  googleRegisterSchema,
} from './auth.validator.js';

const router = Router();

// ── Local credentials ──
router.post('/login', validate(loginSchema), authController.login);
router.post('/activate', validate(activateSchema), authController.activate);
router.post(
  '/register',
  authenticate,
  authorizeAdmin(),
  validate(registerSchema),
  authController.register,
);

// ── Google OAuth ──
router.post('/google/login', validate(googleAuthSchema), authController.googleLogin);
router.post('/google/register', validate(googleRegisterSchema), authController.googleRegister);

// ── Password management ──
router.post(
  '/change-password',
  authenticate,
  validate(changePasswordSchema),
  authController.changePassword,
);
router.post(
  '/set-password',
  authenticate,
  validate(
    z.object({
      newPassword: z
        .string()
        .min(8, 'Password minimal 8 karakter')
        .regex(/[a-zA-Z]/, 'Password harus mengandung huruf')
        .regex(/[0-9]/, 'Password harus mengandung angka'),
      otpCode: z.string().length(6, 'Kode OTP harus 6 digit'),
    }),
  ),
  authController.setPassword,
);

// ── Lupa password (publik, tanpa login) ──
router.post('/forgot-password', validate(forgotPasswordSchema), authController.forgotPassword);
router.post(
  '/forgot-password/verify',
  validate(verifyResetOtpSchema),
  authController.verifyResetOtp,
);
router.post('/reset-password', validate(resetPasswordSchema), authController.resetPassword);

// ── Profile ──
router.post('/request-otp', authenticate, authController.requestOtp);
router.get('/me', authenticate, authController.getMe);

export default router;
