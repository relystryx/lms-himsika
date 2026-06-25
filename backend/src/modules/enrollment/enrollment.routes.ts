import { Router } from 'express';
import { enrollmentController } from './enrollment.controller.js';
import { authenticate } from '../../middlewares/auth.js';
import { authorize } from '../../middlewares/roleGuard.js';
import { validate } from '../../middlewares/validate.js';
import { enrollSchema, leaveRequestSchema } from './enrollment.validator.js';

const router = Router();

router.post(
  '/',
  authenticate,
  authorize('STUDENT'),
  validate(enrollSchema),
  enrollmentController.enroll,
);
router.get('/my', authenticate, authorize('STUDENT'), enrollmentController.getMyEnrollments);

router.post(
  '/:courseId/leave',
  authenticate,
  authorize('STUDENT'),
  validate(leaveRequestSchema),
  enrollmentController.requestLeave,
);
router.get(
  '/course/:courseId/leave-requests',
  authenticate,
  authorize('MENTOR', 'ADMIN'),
  enrollmentController.getLeaveRequests,
);
router.patch(
  '/:enrollmentId/leave/approve',
  authenticate,
  authorize('MENTOR', 'ADMIN'),
  enrollmentController.approveLeave,
);
router.patch(
  '/:enrollmentId/leave/reject',
  authenticate,
  authorize('MENTOR', 'ADMIN'),
  enrollmentController.rejectLeave,
);
router.get(
  '/course/:courseId',
  authenticate,
  authorize('MENTOR', 'ADMIN'),
  enrollmentController.getCourseParticipants,
);

export default router;
