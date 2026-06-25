import { z } from 'zod';

export const sendOtpSchema = z.object({
  type: z.string().default('PASSWORD_CHANGE'),
});

export const verifyOtpSchema = z.object({
  code: z.string().length(6, 'Kode OTP harus 6 digit'),
  type: z.string().default('PASSWORD_CHANGE'),
});
