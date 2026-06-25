import { Router } from 'express';
import { reviewerController } from './reviewer.controller.js';
import { authenticate } from '../../middlewares/auth.js';
import { authorize } from '../../middlewares/roleGuard.js';

const router = Router();

router.post(
  '/course/:courseId',
  authenticate,
  authorize('MENTOR', 'ADMIN'),
  reviewerController.apply,
);
router.get('/course/:courseId', authenticate, reviewerController.getCourseReviewers);
router.patch(
  '/:id/approve',
  authenticate,
  authorize('MENTOR', 'ADMIN'),
  reviewerController.approve,
);
router.patch('/:id/reject', authenticate, authorize('MENTOR', 'ADMIN'), reviewerController.reject);
router.delete('/:id', authenticate, reviewerController.remove);

export default router;
