import { z } from 'zod';

export const sendMessageSchema = z.object({
  content: z.string().min(1, 'Pesan tidak boleh kosong').max(2000, 'Pesan terlalu panjang'),
  isPrivate: z.boolean().optional().default(false),
  parentId: z.string().optional(),
});

export const updateMessageSchema = z.object({
  content: z.string().min(1, 'Pesan tidak boleh kosong').max(2000, 'Pesan terlalu panjang'),
});
