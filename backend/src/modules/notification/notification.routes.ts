import { Router } from 'express';
import { notificationController } from './notification.controller.js';
import { authenticate } from '../../middlewares/auth.js';

const router = Router();

router.get('/', authenticate, notificationController.getAll);
router.get('/unread-count', authenticate, notificationController.getUnreadCount);
router.patch('/:id/read', authenticate, notificationController.markRead);
router.patch('/read-all', authenticate, notificationController.markAllRead);
router.delete('/:id', authenticate, notificationController.delete);
router.delete('/', authenticate, notificationController.deleteAll);

export default router;
