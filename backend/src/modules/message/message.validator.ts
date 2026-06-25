import { z } from 'zod';

export const updateMessageSchema = z.object({
  content: z.string().min(1, 'Pesan tidak boleh kosong'),
});

export const clearChatSchema = z.object({
  partnerId: z.string().optional(),
  groupId: z.string().optional(),
});

export const approvalActionSchema = z.object({
  action: z.enum(['APPROVE', 'REJECT']),
});
