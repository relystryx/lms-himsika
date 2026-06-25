import { z } from 'zod';

const passwordRule = z
  .string()
  .min(8, 'Password minimal 8 karakter')
  .regex(/[a-zA-Z]/, 'Password harus mengandung huruf')
  .regex(/[0-9]/, 'Password harus mengandung angka');

export const loginSchema = z.object({
  email: z.string().email('Format email tidak valid'),
  password: z.string().min(1, 'Password wajib diisi'),
});

/** Admin-only: buat shell akun (email + role, status PENDING). */
export const registerSchema = z.object({
  email: z.string().email('Format email tidak valid'),
  name: z.string().min(2, 'Nama minimal 2 karakter').optional(),
  role: z.enum(['ADMIN', 'MENTOR', 'STUDENT']).default('STUDENT'),
});

/** Publik: user mengisi nama + password untuk mengaktifkan akun PENDING. */
export const activateSchema = z.object({
  email: z.string().email('Format email tidak valid'),
  name: z.string().min(2, 'Nama minimal 2 karakter'),
  password: passwordRule,
});

export const changePasswordSchema = z.object({
  oldPassword: z.string().min(1, 'Password lama wajib diisi'),
  newPassword: passwordRule,
  otpCode: z.string().length(6, 'Kode OTP harus 6 digit'),
});

/** Publik: minta OTP reset password (lupa password). */
export const forgotPasswordSchema = z.object({
  email: z.string().email('Format email tidak valid'),
});

/** Publik: verifikasi OTP reset sebelum membuat password baru. */
export const verifyResetOtpSchema = z.object({
  email: z.string().email('Format email tidak valid'),
  otpCode: z.string().length(6, 'Kode OTP harus 6 digit'),
});

/** Publik: tetapkan password baru memakai OTP reset. */
export const resetPasswordSchema = z.object({
  email: z.string().email('Format email tidak valid'),
  otpCode: z.string().length(6, 'Kode OTP harus 6 digit'),
  newPassword: passwordRule,
});

export const googleAuthSchema = z.object({
  idToken: z.string().min(10, 'ID token Google wajib dikirim'),
});

export const googleRegisterSchema = z.object({
  idToken: z.string().min(10, 'ID token Google wajib dikirim'),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type ActivateInput = z.infer<typeof activateSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type GoogleAuthInput = z.infer<typeof googleAuthSchema>;
