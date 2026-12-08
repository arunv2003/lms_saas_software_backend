import { Router } from 'express';
import { communicationController } from './communication.controller.js';
import { authenticate } from '../../middleware/auth.js';
import { authorize } from '../../middleware/rbac.js';
import { UserRole } from '../../constants/roles.js';

const router = Router();

// All communication endpoints require authentication
router.use(authenticate);

// --- NOTIFICATIONS ---
router.get('/notifications', (req, res, next) =>
  communicationController.getNotifications(req, res, next)
);
router.patch('/notifications/read-all', (req, res, next) =>
  communicationController.markAllAsRead(req, res, next)
);
router.patch('/notifications/:id/read', (req, res, next) =>
  communicationController.markAsRead(req, res, next)
);

// --- NOTIFICATION PREFERENCES ---
router.get('/preferences', (req, res, next) =>
  communicationController.getPreferences(req, res, next)
);
router.put('/preferences', (req, res, next) =>
  communicationController.updatePreferences(req, res, next)
);

// --- CHAT (DIRECT & COURSE CHANNEL) ---
router.get('/chat/messages', (req, res, next) =>
  communicationController.getChatHistory(req, res, next)
);
router.post('/chat/messages', (req, res, next) =>
  communicationController.sendMessage(req, res, next)
);

// --- DISCUSSION FORUMS ---
router.get('/courses/:courseId/forums', (req, res, next) =>
  communicationController.getForumPosts(req, res, next)
);
router.post('/courses/:courseId/forums', (req, res, next) =>
  communicationController.createForumPost(req, res, next)
);
router.post('/courses/:courseId/forums/:postId/reply', (req, res, next) =>
  communicationController.replyForumPost(req, res, next)
);
router.post('/forums/:postId/upvote', (req, res, next) =>
  communicationController.upvoteForumPost(req, res, next)
);

// --- LIVE CLASSES ---
router.get('/live-classes', (req, res, next) =>
  communicationController.getLiveClasses(req, res, next)
);
router.post(
  '/live-classes',
  authorize(UserRole.TEACHER, UserRole.INSTITUTE_ADMIN, UserRole.SUPER_ADMIN),
  (req, res, next) => communicationController.scheduleLiveClass(req, res, next)
);

export const communicationRoutes = router;
