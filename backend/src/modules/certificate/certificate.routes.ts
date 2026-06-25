import { Router } from 'express';
import { certificateController } from './certificate.controller.js';
import { authenticate } from '../../middlewares/auth.js';
import { authorize } from '../../middlewares/roleGuard.js';
import { upload } from '../../middlewares/upload.js';

const router = Router();

// ── Student ──
router.get('/my', authenticate, authorize('STUDENT'), certificateController.getMyCertificates);
router.post(
  '/check/:courseId',
  authenticate,
  authorize('STUDENT'),
  certificateController.checkAndGenerate,
);

// ── Admin ──
router.get('/admin/all', authenticate, authorize('ADMIN'), certificateController.getAllForAdmin);
router.get(
  '/admin/pending-count',
  authenticate,
  authorize('ADMIN'),
  certificateController.getPendingCount,
);
router.patch(
  '/:id',
  authenticate,
  authorize('ADMIN'),
  upload.single('certificate'),
  certificateController.updateStatus,
);

// ── Shared ──
router.get('/:id', authenticate, certificateController.getById);

export default router;
