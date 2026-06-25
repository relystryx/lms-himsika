import { Router } from 'express';
import { otpController } from './otp.controller.js';
import { authenticate } from '../../middlewares/auth.js';
import { validate } from '../../middlewares/validate.js';
import { sendOtpSchema, verifyOtpSchema } from './otp.validator.js';

const router = Router();

router.post('/send', authenticate, validate(sendOtpSchema), otpController.sendOtp);
router.post('/verify', authenticate, validate(verifyOtpSchema), otpController.verifyOtp);

export default router;
