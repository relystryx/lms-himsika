import { z } from 'zod';

const programCategory = z.enum(['Program Edukasi', 'Program IT Eksternal', 'Perlombaan IT']);

export const createProgramSchema = z.object({
  title: z.string().min(3, 'Judul program minimal 3 karakter'),
  description: z.string().min(1, 'Deskripsi wajib diisi'),
  link: z.string().url('Link harus berupa URL yang valid'),
  category: programCategory,
});

export const updateProgramSchema = z.object({
  title: z.string().min(3).optional(),
  description: z.string().min(1).optional(),
  link: z.string().url().optional(),
  category: programCategory.optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
});
