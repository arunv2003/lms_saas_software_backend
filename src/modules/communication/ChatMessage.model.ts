import mongoose, { Document, Schema, Types } from 'mongoose';

export type RoomType = 'DIRECT' | 'COURSE_CHANNEL';

export interface IChatMessage extends Document {
  instituteId: Types.ObjectId;
  roomType: RoomType;
  senderId: Types.ObjectId;
  receiverId?: Types.ObjectId; // For 1-on-1 direct chat
  courseId?: Types.ObjectId;   // For course group chat
  message: string;
  attachments: string[];
  readBy: Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

const ChatMessageSchema = new Schema<IChatMessage>(
  {
    instituteId: { type: Schema.Types.ObjectId, ref: 'Institute', required: true, index: true },
    roomType: { type: String, enum: ['DIRECT', 'COURSE_CHANNEL'], required: true, index: true },
    senderId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    receiverId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    courseId: { type: Schema.Types.ObjectId, ref: 'Course', index: true },
    message: { type: String, required: true, trim: true, maxlength: 4000 },
    attachments: [{ type: String }],
    readBy: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: true }
);

// Indexes for fast message retrieval and conversation lists
ChatMessageSchema.index({ instituteId: 1, courseId: 1, createdAt: -1 });
ChatMessageSchema.index({ instituteId: 1, senderId: 1, receiverId: 1, createdAt: -1 });
ChatMessageSchema.index({ instituteId: 1, receiverId: 1, senderId: 1, createdAt: -1 });

export const ChatMessage = mongoose.model<IChatMessage>('ChatMessage', ChatMessageSchema);
