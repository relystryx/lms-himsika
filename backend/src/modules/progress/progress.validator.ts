import { z } from 'zod';

export const completeSchema = z.object({
  lessonId: z.string().min(1, 'Lesson ID wajib diisi'),
});
