import { Router } from 'express';
import { submissionController } from './submission.controller.js';
import { authenticate } from '../../middlewares/auth.js';
import { authorize } from '../../middlewares/roleGuard.js';
import { validate } from '../../middlewares/validate.js';
import { upload } from '../../middlewares/upload.js';
import { claimSubmissionSchema, reviewSubmissionSchema } from './submission.validator.js';

const router = Router();

// ── Student ──
router.post(
  '/',
  authenticate,
  authorize('STUDENT'),
  upload.single('submission'),
  submissionController.create,
);
router.post(
  '/resubmit',
  authenticate,
  authorize('STUDENT'),
  upload.single('submission'),
  submissionController.resubmit,
);
router.get(
  '/history/:lessonId',
  authenticate,
  authorize('STUDENT'),
  submissionController.getHistory,
);

// ── Reviewer (Mentor/Admin) ──
router.get(
  '/inbox',
  authenticate,
  authorize('MENTOR', 'ADMIN'),
  submissionController.getMentorInbox,
);
router.get(
  '/pending-count',
  authenticate,
  authorize('MENTOR', 'ADMIN'),
  submissionController.getPendingCount,
);
router.get(
  '/course/:courseId',
  authenticate,
  authorize('MENTOR', 'ADMIN'),
  submissionController.getCourseSubmissions,
);
router.patch(
  '/:id/claim',
  authenticate,
  authorize('MENTOR', 'ADMIN'),
  validate(claimSubmissionSchema),
  submissionController.claim,
);
router.patch(
  '/:id/review',
  authenticate,
  authorize('MENTOR', 'ADMIN'),
  validate(reviewSubmissionSchema),
  submissionController.review,
);

// ── Shared ──
router.get('/:id', authenticate, submissionController.getById);

export default router;
