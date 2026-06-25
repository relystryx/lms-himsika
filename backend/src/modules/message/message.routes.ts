import { Router } from 'express';
import { messageController } from './message.controller.js';
import { authenticate } from '../../middlewares/auth.js';
import { validate } from '../../middlewares/validate.js';
import { upload } from '../../middlewares/upload.js';
import { approvalActionSchema, clearChatSchema, updateMessageSchema } from './message.validator.js';

const router = Router();

router.get('/conversations', authenticate, messageController.getConversations);
router.get('/unread-count', authenticate, messageController.getUnreadCount);

router.get('/users', authenticate, messageController.getUsers);
router.get('/users/search', authenticate, messageController.searchUsers);
router.get('/user/:userId/profile', authenticate, messageController.getUserProfile);

router.get('/dm/:partnerId', authenticate, messageController.getPrivateMessages);
router.get('/group/:groupId', authenticate, messageController.getGroupMessages);
router.get('/group/:groupId/members', authenticate, messageController.getGroupMembers);

// Send mendukung lampiran via field `chatImage` (max 5 file).
router.post('/send', authenticate, upload.array('chatImage', 5), messageController.sendMessage);

router.put('/:id', authenticate, validate(updateMessageSchema), messageController.updateMessage);
router.delete('/:id', authenticate, messageController.deleteMessage);
router.post('/clear', authenticate, validate(clearChatSchema), messageController.clearChat);

router.post(
  '/approval/:id/action',
  authenticate,
  validate(approvalActionSchema),
  messageController.handleApprovalAction,
);

export default router;
