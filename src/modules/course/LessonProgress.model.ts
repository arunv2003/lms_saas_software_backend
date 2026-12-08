import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ILessonProgress extends Document {
  instituteId: Types.ObjectId;
  studentId: Types.ObjectId;
  courseId: Types.ObjectId;
  lessonId: Types.ObjectId;
  isCompleted: boolean;
  completedAt?: Date;
  lastWatchedSecond: number;
  createdAt: Date;
  updatedAt: Date;
}

const LessonProgressSchema = new Schema<ILessonProgress>(
  {
    instituteId: { type: Schema.Types.ObjectId, ref: 'Institute', required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    lessonId: { type: Schema.Types.ObjectId, ref: 'Lesson', required: true, index: true },
    isCompleted: { type: Boolean, default: false, index: true },
    completedAt: { type: Date },
    lastWatchedSecond: { type: Number, default: 0 },
  },
  { timestamps: true }
);

LessonProgressSchema.index({ instituteId: 1, studentId: 1, lessonId: 1 }, { unique: true });

export const LessonProgress = mongoose.models.LessonProgress || mongoose.model<ILessonProgress>('LessonProgress', LessonProgressSchema);
