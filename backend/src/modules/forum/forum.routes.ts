import { Router } from 'express';
import { forumController } from './forum.controller.js';
import { authenticate } from '../../middlewares/auth.js';
import { validate } from '../../middlewares/validate.js';
import { sendMessageSchema, updateMessageSchema } from './forum.validator.js';

const router = Router();

// ── Thread (mentor/admin global forum) ──
router.get('/my-threads', authenticate, forumController.getMyThreads);
router.get('/threads', authenticate, forumController.getAllThreads);
router.get('/threads/:threadId', authenticate, forumController.getThread);
router.post(
  '/threads/:threadId/reply',
  authenticate,
  validate(sendMessageSchema),
  forumController.replyToThread,
);

// ── Forum per course ──
router.get('/course/:courseId', authenticate, forumController.getMessages);
router.post(
  '/course/:courseId',
  authenticate,
  validate(sendMessageSchema),
  forumController.sendMessage,
);

// ── Message actions ──
router.put('/:messageId', authenticate, validate(updateMessageSchema), forumController.updateMessage);
router.delete('/:messageId', authenticate, forumController.deleteMessage);

export default router;
