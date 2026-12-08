import { z } from 'zod';
import { NotificationCategory, NotificationType } from './Notification.model.js';

export const dispatchNotificationSchema = z.object({
  userId: z.string().optional(),
  title: z.string().min(1).max(200),
  message: z.string().min(1).max(5000),
  type: z.nativeEnum(NotificationType).optional(),
  category: z.nativeEnum(NotificationCategory).optional(),
  link: z.string().optional(),
});

export const updatePreferencesSchema = z.object({
  inApp: z.boolean().optional(),
  email: z.boolean().optional(),
  sms: z.boolean().optional(),
  examReminders: z.boolean().optional(),
  classReminders: z.boolean().optional(),
  assignmentReminders: z.boolean().optional(),
});

export const sendChatMessageSchema = z.object({
  roomType: z.enum(['DIRECT', 'COURSE_CHANNEL']),
  courseId: z.string().optional(),
  receiverId: z.string().optional(),
  message: z.string().min(1).max(4000),
  attachments: z.array(z.string()).optional(),
});

export const createForumPostSchema = z.object({
  title: z.string().min(3).max(200),
  content: z.string().min(5).max(10000),
  tags: z.array(z.string()).optional(),
});

export const replyForumPostSchema = z.object({
  content: z.string().min(1).max(5000),
});

export const scheduleLiveClassSchema = z.object({
  courseId: z.string().min(1),
  batchId: z.string().optional(),
  title: z.string().min(3).max(200),
  description: z.string().max(2000).optional(),
  scheduledStartTime: z.string().datetime(),
  scheduledEndTime: z.string().datetime(),
  platform: z.enum(['JITSI', 'ZOOM', 'GOOGLE_MEET', 'CUSTOM']).optional(),
  customMeetingLink: z.string().url().optional().or(z.literal('')),
});
