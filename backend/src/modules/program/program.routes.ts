import { Router } from 'express';
import { programController } from './program.controller.js';
import { authenticate } from '../../middlewares/auth.js';
import { authorize } from '../../middlewares/roleGuard.js';
import { validate } from '../../middlewares/validate.js';
import { upload } from '../../middlewares/upload.js';
import { createProgramSchema, updateProgramSchema } from './program.validator.js';

const router = Router();

// Publik
router.get('/', programController.getAll);
router.get('/:id', programController.getById);

// Admin
router.post(
  '/',
  authenticate,
  authorize('ADMIN'),
  upload.single('programImage'),
  validate(createProgramSchema),
  programController.create,
);
router.put(
  '/:id',
  authenticate,
  authorize('ADMIN'),
  upload.single('programImage'),
  validate(updateProgramSchema),
  programController.update,
);
router.delete('/:id', authenticate, authorize('ADMIN'), programController.delete);

export default router;
