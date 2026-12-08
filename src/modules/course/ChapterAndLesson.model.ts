import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IChapter extends Document {
  instituteId: Types.ObjectId;
  courseId: Types.ObjectId;
  title: string;
  description?: string;
  orderIndex: number;
  isPublished: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const ChapterSchema = new Schema<IChapter>(
  {
    instituteId: { type: Schema.Types.ObjectId, ref: 'Institute', required: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    orderIndex: { type: Number, default: 0 },
    isPublished: { type: Boolean, default: true },
  },
  { timestamps: true }
);

ChapterSchema.index({ courseId: 1, orderIndex: 1 });

export const Chapter = mongoose.models.Chapter || mongoose.model<IChapter>('Chapter', ChapterSchema);

export enum LessonContentType {
  VIDEO = 'VIDEO',
  DOCUMENT = 'DOCUMENT',
  QUIZ = 'QUIZ',
  LINK = 'LINK',
}

export interface ILesson extends Document {
  instituteId: Types.ObjectId;
  courseId: Types.ObjectId;
  chapterId: Types.ObjectId;
  title: string;
  contentType: LessonContentType;
  videoUrl?: string;
  videoDurationSeconds?: number;
  documentUrl?: string;
  externalLink?: string;
  orderIndex: number;
  isFreePreview: boolean;
  isPublished: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const LessonSchema = new Schema<ILesson>(
  {
    instituteId: { type: Schema.Types.ObjectId, ref: 'Institute', required: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    chapterId: { type: Schema.Types.ObjectId, ref: 'Chapter', required: true, index: true },
    title: { type: String, required: true, trim: true },
    contentType: {
      type: String,
      enum: Object.values(LessonContentType),
      default: LessonContentType.VIDEO,
    },
    videoUrl: { type: String, default: '' },
    videoDurationSeconds: { type: Number, default: 0 },
    documentUrl: { type: String, default: '' },
    externalLink: { type: String, default: '' },
    orderIndex: { type: Number, default: 0 },
    isFreePreview: { type: Boolean, default: false },
    isPublished: { type: Boolean, default: true },
  },
  { timestamps: true }
);

LessonSchema.index({ chapterId: 1, orderIndex: 1 });

export const Lesson = mongoose.models.Lesson || mongoose.model<ILesson>('Lesson', LessonSchema);
