import { Router } from 'express';
import { courseController } from './course.controller.js';
import { authenticate } from '../../middlewares/auth.js';
import { authorize } from '../../middlewares/roleGuard.js';
import { validate } from '../../middlewares/validate.js';
import { upload } from '../../middlewares/upload.js';
import {
  createCourseSchema,
  createLessonSchema,
  createModuleSchema,
  submitQuizSchema,
  updateCourseSchema,
  updateCourseStatusSchema,
  updateLessonSchema,
  updateModuleSchema,
} from './course.validator.js';

const router = Router();

// ── Course CRUD ──
router.post(
  '/',
  authenticate,
  authorize('MENTOR', 'ADMIN'),
  upload.single('thumbnail'),
  validate(createCourseSchema),
  courseController.create,
);
router.get('/', authenticate, courseController.getAll);
router.get('/pending-count', authenticate, authorize('ADMIN'), courseController.getPendingCount);
router.get('/:id', authenticate, courseController.getById);
router.put(
  '/:id',
  authenticate,
  authorize('MENTOR', 'ADMIN'),
  upload.single('thumbnail'),
  validate(updateCourseSchema),
  courseController.update,
);
router.delete('/:id', authenticate, authorize('MENTOR', 'ADMIN'), courseController.delete);
router.patch(
  '/:id/status',
  authenticate,
  authorize('MENTOR', 'ADMIN'),
  validate(updateCourseStatusSchema),
  courseController.updateStatus,
);
router.patch(
  '/:id/thumbnail',
  authenticate,
  authorize('MENTOR', 'ADMIN'),
  upload.single('thumbnail'),
  courseController.updateThumbnail,
);

// ── Publish workflow ──
router.patch(
  '/:id/request-publish',
  authenticate,
  authorize('MENTOR', 'ADMIN'),
  courseController.requestPublish,
);
router.patch(
  '/:id/approve-publish',
  authenticate,
  authorize('ADMIN'),
  courseController.approvePublish,
);
router.patch(
  '/:id/reject-publish',
  authenticate,
  authorize('ADMIN'),
  courseController.rejectPublish,
);

// ── Module ──
router.post(
  '/:courseId/modules',
  authenticate,
  authorize('MENTOR', 'ADMIN'),
  validate(createModuleSchema),
  courseController.createModule,
);
router.put(
  '/:courseId/modules/:moduleId',
  authenticate,
  authorize('MENTOR', 'ADMIN'),
  validate(updateModuleSchema),
  courseController.updateModule,
);
router.delete(
  '/:courseId/modules/:moduleId',
  authenticate,
  authorize('MENTOR', 'ADMIN'),
  courseController.deleteModule,
);

// ── Lesson ──
router.get('/:courseId/lessons/:lessonId', authenticate, courseController.getLessonFlat);
router.post(
  '/:courseId/modules/:moduleId/lessons',
  authenticate,
  authorize('MENTOR', 'ADMIN'),
  validate(createLessonSchema),
  courseController.createLesson,
);
router.get(
  '/:courseId/modules/:moduleId/lessons/:lessonId',
  authenticate,
  courseController.getLessonById,
);
router.put(
  '/:courseId/modules/:moduleId/lessons/:lessonId',
  authenticate,
  authorize('MENTOR', 'ADMIN'),
  validate(updateLessonSchema),
  courseController.updateLesson,
);
router.delete(
  '/:courseId/modules/:moduleId/lessons/:lessonId',
  authenticate,
  authorize('MENTOR', 'ADMIN'),
  courseController.deleteLesson,
);

// ── Quiz attempt ──
router.post('/:courseId/lessons/:lessonId/quiz/start', authenticate, courseController.startQuiz);
router.post(
  '/:courseId/lessons/:lessonId/quiz/:attemptId/submit',
  authenticate,
  validate(submitQuizSchema),
  courseController.submitQuiz,
);
router.get(
  '/:courseId/lessons/:lessonId/quiz/attempts',
  authenticate,
  courseController.getQuizAttempts,
);
router.get(
  '/:courseId/lessons/:lessonId/quiz/attempts/:attemptId',
  authenticate,
  courseController.getQuizAttemptDetail,
);

export default router;
