import { Router } from 'express';
import { progressController } from './progress.controller.js';
import { authenticate } from '../../middlewares/auth.js';
import { authorize } from '../../middlewares/roleGuard.js';
import { validate } from '../../middlewares/validate.js';
import { completeSchema } from './progress.validator.js';

const router = Router();

router.post(
  '/complete',
  authenticate,
  authorize('STUDENT'),
  validate(completeSchema),
  progressController.markComplete,
);
router.get(
  '/course/:courseId',
  authenticate,
  authorize('STUDENT'),
  progressController.getCourseProgress,
);
router.get(
  '/course/:courseId/user/:userId',
  authenticate,
  authorize('MENTOR', 'ADMIN'),
  progressController.getUserCourseProgress,
);

export default router;
