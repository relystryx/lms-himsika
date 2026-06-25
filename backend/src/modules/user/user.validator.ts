import { z } from 'zod';

const optionalUrl = z.string().url('URL tidak valid').optional().nullable().or(z.literal(''));

export const updateUserSchema = z.object({
  name: z.string().min(2, 'Nama minimal 2 karakter').optional(),
  bio: z.string().optional(),
  avatarUrl: z.string().url().optional().nullable(),
  linkedinUrl: optionalUrl,
  githubUrl: optionalUrl,
  portfolioUrl: optionalUrl,
});

export const createAccountSchema = z.object({
  email: z.string().email('Format email tidak valid'),
  role: z.enum(['ROOT_ADMIN', 'ADMIN', 'MENTOR', 'STUDENT']),
});

export const changeRoleSchema = z.object({
  role: z.enum(['ROOT_ADMIN', 'ADMIN', 'MENTOR', 'STUDENT']),
});

export const bulkCreateSchema = z.object({
  students: z
    .array(
      z.object({
        email: z.string().email('Format email tidak valid'),
        name: z.string().min(2, 'Nama minimal 2 karakter'),
        password: z.string().min(6, 'Password minimal 6 karakter'),
      }),
    )
    .min(1, 'Minimal 1 mahasiswa'),
});

export const updateMentorStatusSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED']),
  adminNote: z.string().optional(),
});

export const requestMentorSchema = z.object({
  reason: z.string().min(10, 'Alasan minimal 10 karakter'),
  expertise: z.string().min(3, 'Bidang keahlian wajib diisi'),
  portfolioLink: z.string().url('URL portfolio tidak valid').optional().or(z.literal('')),
});

export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type CreateAccountInput = z.infer<typeof createAccountSchema>;
export type ChangeRoleInput = z.infer<typeof changeRoleSchema>;
export type BulkCreateInput = z.infer<typeof bulkCreateSchema>;
export type UpdateMentorStatusInput = z.infer<typeof updateMentorStatusSchema>;
export type RequestMentorInput = z.infer<typeof requestMentorSchema>;
