import { Request, Response, NextFunction } from 'express';
import { communicationService } from './communication.service.js';
import { sendResponse, AppError } from '../../utils/apiResponse.js';
import {
  dispatchNotificationSchema,
  updatePreferencesSchema,
  sendChatMessageSchema,
  createForumPostSchema,
  replyForumPostSchema,
  scheduleLiveClassSchema,
} from './communication.validation.js';

export class CommunicationController {
  private getUserId(req: Request): string {
    const id = (req as any).user?.id || (req as any).user?.userId || (req as any).user?._id?.toString();
    if (!id) throw new AppError('Unauthorized: Missing user identity.', 401);
    return id;
  }

  private getInstituteId(req: Request): string {
    const instId =
      (req as any).tenantId ||
      (req as any).user?.instituteId?.toString() ||
      (req as any).tenant?._id?.toString();
    if (!instId && (req as any).user?.role !== 'SUPER_ADMIN') {
      throw new AppError('Forbidden: Tenant context missing.', 403);
    }
    return instId || '';
  }

  private getRole(req: Request): string {
    return (req as any).user?.role;
  }

  // 1. Notifications
  async getNotifications(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await communicationService.getUserNotifications(
        this.getUserId(req),
        this.getInstituteId(req),
        {
          unreadOnly: req.query.unreadOnly === 'true',
          category: req.query.category as string,
          page: Number(req.query.page),
          limit: Number(req.query.limit),
        }
      );
      sendResponse(res, 200, 'Notifications retrieved.', result);
    } catch (err) {
      next(err);
    }
  }

  async markAsRead(req: Request, res: Response, next: NextFunction) {
    try {
      const updated = await communicationService.markAsRead(
        req.params.id as string,
        this.getUserId(req),
        this.getInstituteId(req)
      );
      sendResponse(res, 200, 'Notification marked as read.', updated);
    } catch (err) {
      next(err);
    }
  }

  async markAllAsRead(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await communicationService.markAllAsRead(
        this.getUserId(req),
        this.getInstituteId(req)
      );
      sendResponse(res, 200, 'All notifications marked as read.', result);
    } catch (err) {
      next(err);
    }
  }

  // 2. Preferences
  async getPreferences(req: Request, res: Response, next: NextFunction) {
    try {
      const prefs = await communicationService.getNotificationPreferences(this.getUserId(req));
      sendResponse(res, 200, 'Notification preferences retrieved.', prefs);
    } catch (err) {
      next(err);
    }
  }

  async updatePreferences(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = updatePreferencesSchema.parse(req.body);
      const updated = await communicationService.updateNotificationPreferences(
        this.getUserId(req),
        validated
      );
      sendResponse(res, 200, 'Notification preferences updated.', updated);
    } catch (err) {
      next(err);
    }
  }

  // 3. Chat History & REST Fallback
  async getChatHistory(req: Request, res: Response, next: NextFunction) {
    try {
      const messages = await communicationService.getChatHistory(
        this.getUserId(req),
        this.getRole(req),
        this.getInstituteId(req),
        {
          courseId: req.query.courseId as string,
          otherUserId: req.query.otherUserId as string,
          limit: Number(req.query.limit),
          before: req.query.before as string,
        }
      );
      sendResponse(res, 200, 'Chat messages retrieved.', messages);
    } catch (err) {
      next(err);
    }
  }

  async sendMessage(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = sendChatMessageSchema.parse(req.body);
      const msg = await communicationService.sendMessage(
        this.getUserId(req),
        this.getRole(req),
        this.getInstituteId(req),
        validated
      );
      sendResponse(res, 201, 'Message dispatched.', msg);
    } catch (err) {
      next(err);
    }
  }

  // 4. Discussion Forums
  async getForumPosts(req: Request, res: Response, next: NextFunction) {
    try {
      const posts = await communicationService.getForumPosts(
        req.params.courseId as string,
        this.getInstituteId(req),
        this.getUserId(req),
        this.getRole(req)
      );
      sendResponse(res, 200, 'Forum posts retrieved.', posts);
    } catch (err) {
      next(err);
    }
  }

  async createForumPost(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = createForumPostSchema.parse(req.body);
      const post = await communicationService.createForumPost(
        req.params.courseId as string,
        this.getInstituteId(req),
        this.getUserId(req),
        this.getRole(req),
        validated
      );
      sendResponse(res, 201, 'Discussion topic created.', post);
    } catch (err) {
      next(err);
    }
  }

  async replyForumPost(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = replyForumPostSchema.parse(req.body);
      const updatedPost = await communicationService.replyForumPost(
        req.params.courseId as string,
        req.params.postId as string,
        this.getInstituteId(req),
        this.getUserId(req),
        this.getRole(req),
        validated.content
      );
      sendResponse(res, 201, 'Reply posted successfully.', updatedPost);
    } catch (err) {
      next(err);
    }
  }

  async upvoteForumPost(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await communicationService.upvoteForumPost(
        req.params.postId as string,
        this.getUserId(req),
        this.getInstituteId(req)
      );
      sendResponse(res, 200, 'Upvote status updated.', result);
    } catch (err) {
      next(err);
    }
  }

  // 5. Live Classes
  async scheduleLiveClass(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = scheduleLiveClassSchema.parse(req.body);
      const liveClass = await communicationService.scheduleLiveClass(
        this.getInstituteId(req),
        this.getUserId(req),
        validated
      );
      sendResponse(res, 201, 'Live class scheduled successfully.', liveClass);
    } catch (err) {
      next(err);
    }
  }

  async getLiveClasses(req: Request, res: Response, next: NextFunction) {
    try {
      const classes = await communicationService.getLiveClasses(
        this.getInstituteId(req),
        this.getUserId(req),
        this.getRole(req),
        { status: req.query.status as string }
      );
      sendResponse(res, 200, 'Live classes retrieved.', classes);
    } catch (err) {
      next(err);
    }
  }
}

export const communicationController = new CommunicationController();
