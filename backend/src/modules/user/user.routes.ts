import { Router } from 'express';
import { userController } from './user.controller.js';
import { authenticate } from '../../middlewares/auth.js';
import { authorizeAdmin } from '../../middlewares/roleGuard.js';
import { validate } from '../../middlewares/validate.js';
import { upload, uploadCV } from '../../middlewares/upload.js';
import {
  bulkCreateSchema,
  changeRoleSchema,
  createAccountSchema,
  requestMentorSchema,
  updateMentorStatusSchema,
  updateUserSchema,
} from './user.validator.js';

const router = Router();

// ── List & create ──
router.get('/', authenticate, authorizeAdmin(), userController.getAll);
router.get('/super-admins', authenticate, userController.getSuperAdmins);
router.post(
  '/',
  authenticate,
  authorizeAdmin(),
  validate(createAccountSchema),
  userController.createAccount,
);
router.post(
  '/bulk',
  authenticate,
  authorizeAdmin(),
  validate(bulkCreateSchema),
  userController.bulkCreate,
);

// ── Mentor applications ──
router.get(
  '/mentor-applications',
  authenticate,
  authorizeAdmin(),
  userController.getAllMentorApplications,
);
router.get('/mentors/pending', authenticate, authorizeAdmin(), userController.getPendingMentors);
router.get(
  '/mentors/pending-count',
  authenticate,
  authorizeAdmin(),
  userController.getPendingMentorCount,
);
router.patch(
  '/mentor-applications/:id/status',
  authenticate,
  authorizeAdmin(),
  validate(updateMentorStatusSchema),
  userController.updateMentorStatus,
);
router.get('/my-mentor-applications', authenticate, userController.getMyMentorApplications);
router.post(
  '/request-mentor',
  authenticate,
  uploadCV,
  validate(requestMentorSchema),
  userController.requestMentor,
);

// ── Detail & update ──
router.get('/:id', authenticate, authorizeAdmin(), userController.getById);
router.put('/:id', authenticate, validate(updateUserSchema), userController.update);
router.patch('/:id', authenticate, validate(updateUserSchema), userController.update);
router.patch('/:id/avatar', authenticate, upload.single('avatar'), userController.updateAvatar);
router.patch(
  '/:id/role',
  authenticate,
  authorizeAdmin(),
  validate(changeRoleSchema),
  userController.changeRole,
);
router.patch('/:id/activate', authenticate, authorizeAdmin(), userController.activate);
router.patch('/:id/deactivate', authenticate, authorizeAdmin(), userController.deactivate);
router.delete('/:id', authenticate, authorizeAdmin(), userController.deleteAccount);

export default router;
