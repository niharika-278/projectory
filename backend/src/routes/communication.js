import { Router } from 'express';
import {
  getDiscussions, postDiscussion,
  confirmCompletion, getCompletionStatus,
  getNotifications, markNotificationRead, markAllNotificationsRead, getUnreadCount
} from '../controllers/communicationController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

// Discussions
router.get('/projects/:id/discussions',  authenticate, getDiscussions);
router.post('/projects/:id/discussions', authenticate, postDiscussion);

// Completion
router.post('/projects/:id/confirm-completion', authenticate, confirmCompletion);
router.get('/projects/:id/completion-status',   authenticate, getCompletionStatus);

// Notifications
router.get('/notifications',              authenticate, getNotifications);
router.get('/notifications/unread-count', authenticate, getUnreadCount);
router.patch('/notifications/read-all',   authenticate, markAllNotificationsRead);
router.patch('/notifications/:id/read',   authenticate, markNotificationRead);

export default router;

