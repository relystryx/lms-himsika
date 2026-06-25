import { z } from 'zod';

export const claimSubmissionSchema = z.object({
  status: z.literal('REVIEWED'),
});

export const reviewSubmissionSchema = z.object({
  status: z.enum(['ACCEPTED', 'REJECTED']),
  rating: z.number().int().min(1).max(5).optional(),
  reviewData: z
    .object({
      checklist: z.array(z.object({ item: z.string(), checked: z.boolean() })).optional(),
      notes: z.string().optional(),
    })
    .optional(),
});
