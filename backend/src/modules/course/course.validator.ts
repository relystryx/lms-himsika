import { z } from 'zod';

export const createCourseSchema = z.object({
  title: z.string().min(3, 'Judul minimal 3 karakter'),
  description: z.string().optional(),
});

export const updateCourseSchema = z.object({
  title: z.string().min(3, 'Judul minimal 3 karakter').optional(),
  description: z.string().optional().nullable(),
});

export const updateCourseStatusSchema = z.object({
  status: z.enum(['DRAFT', 'PENDING', 'UPDATE', 'PUBLISHED', 'ARCHIVED']),
});

export const createModuleSchema = z.object({
  title: z.string().min(2, 'Judul module minimal 2 karakter'),
  order: z.number().int().min(1).optional(),
});

export const updateModuleSchema = z.object({
  title: z.string().min(2).optional(),
  order: z.number().int().min(1).optional(),
});

const lessonType = z.enum(['CONTENT', 'QUIZ', 'SUBMISSION']);

export const createLessonSchema = z.object({
  title: z.string().min(2, 'Judul lesson minimal 2 karakter'),
  type: lessonType.optional(),
  content: z.string().optional(),
  quizData: z.any().optional(),
  submissionConfig: z.any().optional(),
  order: z.number().int().min(1).optional(),
});

export const updateLessonSchema = z.object({
  title: z.string().min(2).optional(),
  type: lessonType.optional(),
  content: z.string().optional().nullable(),
  quizData: z.any().optional().nullable(),
  submissionConfig: z.any().optional().nullable(),
  order: z.number().int().min(1).optional(),
});

export const submitQuizSchema = z.object({
  answers: z.record(z.string(), z.number()),
});
