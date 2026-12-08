import { Types } from 'mongoose';
import {
  Notification,
  NotificationType,
  NotificationCategory,
  INotification,
} from './Notification.model.js';
import { User, IUser } from '../auth/User.model.js';
import { ChatMessage, IChatMessage } from './ChatMessage.model.js';
import { ForumPost, IForumPost } from './ForumPost.model.js';
import { LiveClass, LiveClassStatus, ILiveClass } from '../liveClass/LiveClass.model.js';
import { Course } from '../course/Course.model.js';
import { Enrollment, EnrollmentStatus } from '../enrollment/Enrollment.model.js';
import { emailService } from './email.service.js';
import { smsService } from './sms.service.js';
import { socketService } from './socket.service.js';
import { AppError } from '../../utils/apiResponse.js';
import { UserRole } from '../../constants/roles.js';
import { paymentService } from '../payment/payment.service.js';

export interface DispatchNotificationDTO {
  instituteId: string;
  userId?: string; // null for institute broadcast
  title: string;
  message: string;
  type?: NotificationType;
  category?: NotificationCategory;
  link?: string;
  metadata?: Record<string, any>;
  channels?: {
    inApp?: boolean;
    email?: boolean;
    sms?: boolean;
  };
}

export class CommunicationService {
  /**
   * 1. Central Notification Dispatcher with User Preference Enforcement
   */
  async dispatchNotification(dto: DispatchNotificationDTO): Promise<INotification> {
    const instId = dto.instituteId && Types.ObjectId.isValid(dto.instituteId) ? new Types.ObjectId(dto.instituteId) : undefined;
    const targetUserId = dto.userId && Types.ObjectId.isValid(dto.userId) ? new Types.ObjectId(dto.userId) : undefined;

    // 1. Create In-App Notification in DB
    const notification = await Notification.create({
      instituteId: instId,
      userId: targetUserId,
      title: dto.title,
      message: dto.message,
      type: dto.type || NotificationType.INFO,
      category: dto.category || NotificationCategory.GENERAL,
      link: dto.link || '',
      metadata: dto.metadata || {},
      isRead: false,
    });

    // 2. Real-time push via Socket.IO
    if (dto.userId) {
      socketService.emitToUser(dto.userId, 'new_notification', notification);
    } else if (dto.instituteId) {
      socketService.emitToInstitute(dto.instituteId, 'new_notification', notification);
    }

    // 3. Optional Multi-channel dispatch (Email & SMS) if directed to specific user
    if (dto.userId) {
      const recipient = await User.findById(targetUserId);
      if (recipient && !recipient.isDeleted) {
        const prefs = recipient.notificationPreferences || {
          inApp: true,
          email: true,
          sms: false,
          examReminders: true,
          classReminders: true,
          assignmentReminders: true,
        };

        // Determine if Email is allowed
        const allowEmail = dto.channels?.email !== false && prefs.email;
        if (allowEmail && recipient.email) {
          emailService.sendEmail({
            to: recipient.email,
            subject: `[LMS Notification] ${dto.title}`,
            text: dto.message,
          }).catch((e) => console.error('Failed to send async notification email:', e));
        }

        // Determine if SMS is allowed
        const allowSMS = dto.channels?.sms !== false && prefs.sms;
        if (allowSMS && recipient.phone) {
          smsService.sendSMS({
            to: recipient.phone,
            message: `[LMS] ${dto.title}: ${dto.message}`,
          }).catch((e) => console.error('Failed to send async notification SMS:', e));
        }
      }
    }

    return notification;
  }

  /**
   * 2. Get User In-App Notifications with Pagination & Filters
   */
  async getUserNotifications(userId: string, instituteId: string, query: { unreadOnly?: boolean; category?: string; page?: number; limit?: number }) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(query.limit) || 15));
    const skip = (page - 1) * limit;

    const filter: any = {};
    if (instituteId && Types.ObjectId.isValid(instituteId)) {
      filter.instituteId = new Types.ObjectId(instituteId);
      filter.$or = [
        { userId: new Types.ObjectId(userId) },
        { userId: null }, // Institute-wide broadcasts
      ];
    } else {
      // Super Admin or global scope
      filter.$or = [
        { userId: new Types.ObjectId(userId) },
        { userId: null, instituteId: null },
      ];
    }

    if (query.unreadOnly) {
      filter.isRead = false;
    }
    if (query.category) {
      filter.category = query.category;
    }

    const unreadCountFilter: any = {};
    if (instituteId && Types.ObjectId.isValid(instituteId)) {
      unreadCountFilter.instituteId = new Types.ObjectId(instituteId);
      unreadCountFilter.$or = [{ userId: new Types.ObjectId(userId) }, { userId: null }];
    } else {
      unreadCountFilter.$or = [
        { userId: new Types.ObjectId(userId) },
        { userId: null, instituteId: null },
      ];
    }
    unreadCountFilter.isRead = false;

    const [notifications, total, unreadCount] = await Promise.all([
      Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      Notification.countDocuments(filter),
      Notification.countDocuments(unreadCountFilter),
    ]);

    return {
      notifications,
      total,
      unreadCount,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * 3. Mark Notification as Read
   */
  async markAsRead(notificationId: string, userId: string, instituteId: string) {
    const filter: any = {
      _id: new Types.ObjectId(notificationId),
      $or: [{ userId: new Types.ObjectId(userId) }, { userId: null }],
    };
    if (instituteId && Types.ObjectId.isValid(instituteId)) {
      filter.instituteId = new Types.ObjectId(instituteId);
    }

    const notif = await Notification.findOneAndUpdate(
      filter,
      { isRead: true },
      { returnDocument: 'after' }
    );
    if (!notif) {
      throw new AppError('Notification not found or access denied.', 404);
    }
    return notif;
  }

  /**
   * 4. Mark All Notifications as Read for User
   */
  async markAllAsRead(userId: string, instituteId: string) {
    const filter: any = {
      $or: [{ userId: new Types.ObjectId(userId) }, { userId: null }],
      isRead: false,
    };
    if (instituteId && Types.ObjectId.isValid(instituteId)) {
      filter.instituteId = new Types.ObjectId(instituteId);
    }

    const result = await Notification.updateMany(
      filter,
      { isRead: true }
    );
    return { modifiedCount: result.modifiedCount };
  }

  /**
   * 5. Notification Preferences
   */
  async getNotificationPreferences(userId: string) {
    const user = await User.findById(userId).select('notificationPreferences email phone');
    if (!user) throw new AppError('User not found', 404);

    return (
      user.notificationPreferences || {
        inApp: true,
        email: true,
        sms: false,
        examReminders: true,
        classReminders: true,
        assignmentReminders: true,
      }
    );
  }

  async updateNotificationPreferences(userId: string, prefs: any) {
    const user = await User.findByIdAndUpdate(
      userId,
      {
        $set: {
          'notificationPreferences.inApp': prefs.inApp ?? true,
          'notificationPreferences.email': prefs.email ?? true,
          'notificationPreferences.sms': prefs.sms ?? false,
          'notificationPreferences.examReminders': prefs.examReminders ?? true,
          'notificationPreferences.classReminders': prefs.classReminders ?? true,
          'notificationPreferences.assignmentReminders': prefs.assignmentReminders ?? true,
        },
      },
      { returnDocument: 'after' }
    ).select('notificationPreferences');

    return user?.notificationPreferences;
  }

  /**
   * 6. Course & Direct Chat Message History
   */
  async getChatHistory(userId: string, role: string, instituteId: string, query: { courseId?: string; otherUserId?: string; limit?: number; before?: string }) {
    const instId = new Types.ObjectId(instituteId);
    const limit = Math.min(50, Math.max(1, Number(query.limit) || 30));

    if (query.courseId) {
      // 1. Course Channel Chat History
      const isAuthorized = await socketService.verifyCourseAccess(userId, role, query.courseId, instituteId);
      if (!isAuthorized) {
        throw new AppError('Forbidden: Not authorized to view this course channel chat.', 403);
      }

      const filter: any = {
        instituteId: instId,
        roomType: 'COURSE_CHANNEL',
        courseId: new Types.ObjectId(query.courseId),
      };
      if (query.before) {
        filter.createdAt = { $lt: new Date(query.before) };
      }

      const messages = await ChatMessage.find(filter)
        .sort({ createdAt: -1 })
        .limit(limit)
        .populate('senderId', 'firstName lastName avatarUrl role');

      return messages.reverse();
    } else if (query.otherUserId) {
      // 2. Direct 1-on-1 Chat History
      const uA = new Types.ObjectId(userId);
      const uB = new Types.ObjectId(query.otherUserId);

      // Verify other user in same institute
      const otherUser = await User.findOne({ _id: uB, instituteId: instId, isDeleted: false });
      if (!otherUser) {
        throw new AppError('User not found in this institute.', 404);
      }

      const filter: any = {
        instituteId: instId,
        roomType: 'DIRECT',
        $or: [
          { senderId: uA, receiverId: uB },
          { senderId: uB, receiverId: uA },
        ],
      };
      if (query.before) {
        filter.createdAt = { $lt: new Date(query.before) };
      }

      const messages = await ChatMessage.find(filter)
        .sort({ createdAt: -1 })
        .limit(limit)
        .populate('senderId', 'firstName lastName avatarUrl role');

      return messages.reverse();
    } else {
      throw new AppError('Must specify either courseId or otherUserId.', 400);
    }
  }

  /**
   * 7. Send Chat Message via REST API (Alternative / Fallback to WebSocket)
   */
  async sendMessage(userId: string, role: string, instituteId: string, data: { roomType: 'DIRECT' | 'COURSE_CHANNEL'; courseId?: string; receiverId?: string; message: string; attachments?: string[] }) {
    const instId = new Types.ObjectId(instituteId);

    if (data.roomType === 'COURSE_CHANNEL') {
      if (!data.courseId) throw new AppError('courseId required for COURSE_CHANNEL message', 400);

      const isAuthorized = await socketService.verifyCourseAccess(userId, role, data.courseId, instituteId);
      if (!isAuthorized) {
        throw new AppError('Forbidden: Not authorized to post to this course chat.', 403);
      }

      const message = await ChatMessage.create({
        instituteId: instId,
        roomType: 'COURSE_CHANNEL',
        courseId: new Types.ObjectId(data.courseId),
        senderId: new Types.ObjectId(userId),
        message: data.message.trim(),
        attachments: data.attachments || [],
        readBy: [new Types.ObjectId(userId)],
      });

      const populated = await ChatMessage.findById(message._id).populate('senderId', 'firstName lastName avatarUrl role');
      socketService.emitToCourse(data.courseId, 'receive_course_message', populated);
      return populated;
    } else {
      if (!data.receiverId) throw new AppError('receiverId required for DIRECT message', 400);

      const otherUser = await User.findOne({
        _id: new Types.ObjectId(data.receiverId),
        instituteId: instId,
        isDeleted: false,
      });
      if (!otherUser) {
        throw new AppError('Recipient not found in your institute.', 404);
      }

      const message = await ChatMessage.create({
        instituteId: instId,
        roomType: 'DIRECT',
        senderId: new Types.ObjectId(userId),
        receiverId: new Types.ObjectId(data.receiverId),
        message: data.message.trim(),
        attachments: data.attachments || [],
        readBy: [new Types.ObjectId(userId)],
      });

      const populated = await ChatMessage.findById(message._id).populate('senderId', 'firstName lastName avatarUrl role');

      const roomKey = socketService.getDirectRoomKey(userId, data.receiverId);
      socketService.emitToUser(data.receiverId, 'direct_message_notification', populated);

      return populated;
    }
  }

  /**
   * 8. Course Discussion Forums
   */
  async getForumPosts(courseId: string, instituteId: string, userId: string, role: string) {
    const isAuthorized = await socketService.verifyCourseAccess(userId, role, courseId, instituteId);
    if (!isAuthorized) {
      throw new AppError('Forbidden: Not enrolled or assigned to this course.', 403);
    }

    const posts = await ForumPost.find({
      instituteId: new Types.ObjectId(instituteId),
      courseId: new Types.ObjectId(courseId),
    })
      .sort({ isPinned: -1, createdAt: -1 })
      .populate('authorId', 'firstName lastName avatarUrl role')
      .populate('replies.authorId', 'firstName lastName avatarUrl role');

    return posts;
  }

  async createForumPost(courseId: string, instituteId: string, authorId: string, role: string, data: { title: string; content: string; tags?: string[] }) {
    const isAuthorized = await socketService.verifyCourseAccess(authorId, role, courseId, instituteId);
    if (!isAuthorized) {
      throw new AppError('Forbidden: Not enrolled or assigned to this course.', 403);
    }

    const post = await ForumPost.create({
      instituteId: new Types.ObjectId(instituteId),
      courseId: new Types.ObjectId(courseId),
      authorId: new Types.ObjectId(authorId),
      title: data.title.trim(),
      content: data.content.trim(),
      tags: data.tags || [],
      upvotes: [],
      replies: [],
    });

    const populated = await ForumPost.findById(post._id).populate('authorId', 'firstName lastName avatarUrl role');

    // Notify course members via socket
    socketService.emitToCourse(courseId, 'new_forum_post', populated);

    return populated;
  }

  async replyForumPost(courseId: string, postId: string, instituteId: string, authorId: string, role: string, content: string) {
    const isAuthorized = await socketService.verifyCourseAccess(authorId, role, courseId, instituteId);
    if (!isAuthorized) {
      throw new AppError('Forbidden: Not authorized in this course.', 403);
    }

    const post = await ForumPost.findOne({
      _id: new Types.ObjectId(postId),
      courseId: new Types.ObjectId(courseId),
      instituteId: new Types.ObjectId(instituteId),
    });

    if (!post) throw new AppError('Forum post not found', 404);
    if (post.isLocked) throw new AppError('This discussion thread has been locked by an instructor.', 400);

    const replyId = new Types.ObjectId();
    const newReply = {
      _id: replyId,
      authorId: new Types.ObjectId(authorId),
      content: content.trim(),
      upvotes: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    post.replies.push(newReply as any);
    await post.save();

    const updatedPost = await ForumPost.findById(postId)
      .populate('authorId', 'firstName lastName avatarUrl role')
      .populate('replies.authorId', 'firstName lastName avatarUrl role');

    // Real-time broadcast to course
    socketService.emitToCourse(courseId, 'forum_reply_added', { postId, reply: newReply });

    // Send notification to post author if reply is by someone else
    if (post.authorId.toString() !== authorId) {
      this.dispatchNotification({
        instituteId,
        userId: post.authorId.toString(),
        title: 'New Reply on Your Discussion',
        message: `Someone replied to your topic: "${post.title}"`,
        category: NotificationCategory.GENERAL,
        link: `/student/courses/${courseId}/forum`,
      }).catch((e) => console.error('Forum reply notification error:', e));
    }

    return updatedPost;
  }

  async upvoteForumPost(postId: string, userId: string, instituteId: string) {
    const uId = new Types.ObjectId(userId);
    const post = await ForumPost.findOne({
      _id: new Types.ObjectId(postId),
      instituteId: new Types.ObjectId(instituteId),
    });
    if (!post) throw new AppError('Post not found', 404);

    const hasUpvoted = post.upvotes.some((id) => id.toString() === userId);
    if (hasUpvoted) {
      post.upvotes = post.upvotes.filter((id) => id.toString() !== userId);
    } else {
      post.upvotes.push(uId);
    }

    await post.save();
    return { upvotesCount: post.upvotes.length, hasUpvoted: !hasUpvoted };
  }

  /**
   * 9. Live Class Scheduling & Meeting Links
   */
  async scheduleLiveClass(
    instituteId: string,
    instructorId: string,
    data: {
      courseId: string;
      batchId?: string;
      title: string;
      description?: string;
      scheduledStartTime: string | Date;
      scheduledEndTime: string | Date;
      platform?: 'JITSI' | 'ZOOM' | 'GOOGLE_MEET' | 'CUSTOM';
      customMeetingLink?: string;
    }
  ) {
    await paymentService.checkInstituteLimits(instituteId, 'LIVE_CLASSES');

    const instId = new Types.ObjectId(instituteId);
    const cId = new Types.ObjectId(data.courseId);

    const course = await Course.findOne({ _id: cId, instituteId: instId, isDeleted: false });
    if (!course) throw new AppError('Course not found in your institute.', 404);

    const startTime = new Date(data.scheduledStartTime);
    const endTime = new Date(data.scheduledEndTime);

    if (isNaN(startTime.getTime()) || isNaN(endTime.getTime())) {
      throw new AppError('Invalid start or end time format.', 400);
    }
    if (endTime <= startTime) {
      throw new AppError('End time must be after start time.', 400);
    }

    const platform = data.platform || 'JITSI';
    let meetingLink = data.customMeetingLink?.trim() || '';

    // Auto-generate free, zero-friction Jitsi Meet link if none provided
    if (!meetingLink) {
      const roomSlug = `LMS-${instId.toString().substring(0, 6)}-${cId.toString().substring(0, 6)}-${Date.now()}`;
      meetingLink = `https://meet.jit.si/${roomSlug}`;
    }

    const liveClass = await LiveClass.create({
      instituteId: instId,
      courseId: cId,
      batchId: data.batchId ? new Types.ObjectId(data.batchId) : undefined,
      instructorId: new Types.ObjectId(instructorId),
      title: data.title.trim(),
      description: data.description || '',
      scheduledStartTime: startTime,
      scheduledEndTime: endTime,
      meetingLink,
      platform,
      status: LiveClassStatus.SCHEDULED,
    });

    // Notify all enrolled students
    const enrollments = await Enrollment.find({
      courseId: cId,
      instituteId: instId,
      status: EnrollmentStatus.ACTIVE,
    }).populate('studentId', 'email phone firstName lastName');

    await Promise.allSettled(
      enrollments.map((enroll) => {
        const student = enroll.studentId as any;
        if (student?._id) {
          return this.dispatchNotification({
            instituteId,
            userId: student._id.toString(),
            title: `Live Class Scheduled: ${liveClass.title}`,
            message: `Class "${liveClass.title}" is scheduled for ${startTime.toLocaleString()}.`,
            category: NotificationCategory.LIVE_CLASS,
            link: liveClass.meetingLink,
            channels: { inApp: true, email: true, sms: false },
          });
        }
        return Promise.resolve();
      })
    );

    return liveClass;
  }

  /**
   * 10. Get Live Classes
   */
  async getLiveClasses(instituteId: string, userId: string, role: string, query?: { status?: string }) {
    const instId = new Types.ObjectId(instituteId);
    const filter: any = { instituteId: instId };

    if (query?.status) {
      filter.status = query.status;
    }

    if (role === UserRole.STUDENT) {
      // Find courses student is actively enrolled in
      const enrollments = await Enrollment.find({
        studentId: new Types.ObjectId(userId),
        instituteId: instId,
        status: { $in: [EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED] },
      });
      const courseIds = enrollments.map((e) => e.courseId);
      filter.courseId = { $in: courseIds };
    } else if (role === UserRole.TEACHER) {
      filter.instructorId = new Types.ObjectId(userId);
    }

    return await LiveClass.find(filter)
      .sort({ scheduledStartTime: 1 })
      .populate('courseId', 'title slug thumbnail')
      .populate('instructorId', 'firstName lastName email avatarUrl');
  }
}

export const communicationService = new CommunicationService();
