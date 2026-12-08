import mongoose, { Document, Schema, Types } from 'mongoose';

export enum LiveClassStatus {
  SCHEDULED = 'SCHEDULED',
  LIVE = 'LIVE',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

export interface ILiveClass extends Document {
  instituteId: Types.ObjectId;
  courseId?: Types.ObjectId;
  batchId?: Types.ObjectId;
  instructorId: Types.ObjectId;
  title: string;
  description?: string;
  scheduledStartTime: Date;
  scheduledEndTime: Date;
  meetingLink: string;
  platform: 'JITSI' | 'ZOOM' | 'GOOGLE_MEET' | 'CUSTOM';
  status: LiveClassStatus;
  createdAt: Date;
  updatedAt: Date;
}

const LiveClassSchema = new Schema<ILiveClass>(
  {
    instituteId: { type: Schema.Types.ObjectId, ref: 'Institute', required: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: 'Course', index: true },
    batchId: { type: Schema.Types.ObjectId, ref: 'Batch', index: true },
    instructorId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    scheduledStartTime: { type: Date, required: true, index: true },
    scheduledEndTime: { type: Date, required: true },
    meetingLink: { type: String, required: true },
    platform: { type: String, enum: ['JITSI', 'ZOOM', 'GOOGLE_MEET', 'CUSTOM'], default: 'JITSI' },
    status: {
      type: String,
      enum: Object.values(LiveClassStatus),
      default: LiveClassStatus.SCHEDULED,
      index: true,
    },
  },
  { timestamps: true }
);

export const LiveClass = mongoose.models.LiveClass || mongoose.model<ILiveClass>('LiveClass', LiveClassSchema);
