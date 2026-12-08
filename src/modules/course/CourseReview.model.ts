import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ICourseReview extends Document {
  instituteId: Types.ObjectId;
  studentId: Types.ObjectId;
  courseId: Types.ObjectId;
  rating: number;
  review: string;
  createdAt: Date;
  updatedAt: Date;
}

const CourseReviewSchema = new Schema<ICourseReview>(
  {
    instituteId: { type: Schema.Types.ObjectId, ref: 'Institute', required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    review: { type: String, required: true, trim: true, maxlength: 1000 },
  },
  { timestamps: true }
);

CourseReviewSchema.index({ instituteId: 1, studentId: 1, courseId: 1 }, { unique: true });

export const CourseReview = mongoose.models.CourseReview || mongoose.model<ICourseReview>('CourseReview', CourseReviewSchema);
