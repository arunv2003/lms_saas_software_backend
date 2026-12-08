import mongoose, { Document, Schema, Types } from 'mongoose';

export enum NotificationType {
  INFO = 'INFO',
  ALERT = 'ALERT',
  REMINDER = 'REMINDER',
  ANNOUNCEMENT = 'ANNOUNCEMENT',
}

export enum NotificationCategory {
  GENERAL = 'GENERAL',
  EXAM = 'EXAM',
  ASSIGNMENT = 'ASSIGNMENT',
  LIVE_CLASS = 'LIVE_CLASS',
  SYSTEM = 'SYSTEM',
  PAYMENT = 'PAYMENT',
}

export interface INotification extends Document {
  instituteId?: Types.ObjectId;
  userId?: Types.ObjectId; // null for institute-wide broadcast
  title: string;
  message: string;
  type: NotificationType;
  category: NotificationCategory;
  link?: string;
  metadata?: Record<string, any>;
  isRead: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const NotificationSchema = new Schema<INotification>(
  {
    instituteId: { type: Schema.Types.ObjectId, ref: 'Institute', required: false, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true },
    type: {
      type: String,
      enum: Object.values(NotificationType),
      default: NotificationType.INFO,
    },
    category: {
      type: String,
      enum: Object.values(NotificationCategory),
      default: NotificationCategory.GENERAL,
      index: true,
    },
    link: { type: String, default: '' },
    metadata: { type: Schema.Types.Mixed, default: {} },
    isRead: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

NotificationSchema.index({ instituteId: 1, userId: 1, isRead: 1, createdAt: -1 });

export const Notification = mongoose.model<INotification>('Notification', NotificationSchema);
