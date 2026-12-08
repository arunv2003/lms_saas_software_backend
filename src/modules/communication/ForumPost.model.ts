import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IForumReply {
  _id: Types.ObjectId;
  authorId: Types.ObjectId;
  content: string;
  upvotes: Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

export interface IForumPost extends Document {
  instituteId: Types.ObjectId;
  courseId: Types.ObjectId;
  authorId: Types.ObjectId;
  title: string;
  content: string;
  tags: string[];
  upvotes: Types.ObjectId[];
  replies: IForumReply[];
  isPinned: boolean;
  isLocked: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const ForumReplySchema = new Schema<IForumReply>(
  {
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    content: { type: String, required: true, trim: true, maxlength: 5000 },
    upvotes: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: true }
);

const ForumPostSchema = new Schema<IForumPost>(
  {
    instituteId: { type: Schema.Types.ObjectId, ref: 'Institute', required: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    content: { type: String, required: true, trim: true, maxlength: 10000 },
    tags: [{ type: String, trim: true }],
    upvotes: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    replies: [ForumReplySchema],
    isPinned: { type: Boolean, default: false },
    isLocked: { type: Boolean, default: false },
  },
  { timestamps: true }
);

ForumPostSchema.index({ instituteId: 1, courseId: 1, isPinned: -1, createdAt: -1 });

export const ForumPost = mongoose.model<IForumPost>('ForumPost', ForumPostSchema);
