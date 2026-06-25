import { z } from 'zod';

export const enrollSchema = z.object({
  courseId: z.string().min(1, 'Course ID wajib diisi'),
});

export const leaveRequestSchema = z.object({
  leaveReason: z.string().min(1, 'Alasan keluar wajib diisi').max(1000, 'Alasan terlalu panjang'),
  leaveNote: z.string().max(500, 'Catatan terlalu panjang').optional(),
});
