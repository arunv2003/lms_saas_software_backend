import mongoose, { Document, Schema, Types } from 'mongoose';

export enum CourseStatus {
  DRAFT = 'DRAFT',
  PUBLISHED = 'PUBLISHED',
  ARCHIVED = 'ARCHIVED',
}

export interface ICourseSemester {
  semesterNumber: number;
  title?: string;
  subjectIds: Types.ObjectId[];
}

export interface ICourse extends Document {
  instituteId: Types.ObjectId;
  title: string;
  slug: string;
  description: string;
  totalSemesters: number;
  semesters: ICourseSemester[];
  subjectId?: Types.ObjectId;
  subject?: string;
  subjectIds: Types.ObjectId[];
  subjects: string[];
  categoryId?: Types.ObjectId;
  instructorIds: Types.ObjectId[];
  thumbnailUrl: string;
  pricing: {
    isFree: boolean;
    price: number;
    offerPrice?: number;
    currency: string;
  };
  level: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
  status: CourseStatus;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const CourseSchema = new Schema<ICourse>(
  {
    instituteId: { type: Schema.Types.ObjectId, ref: 'Institute', required: true, index: true },
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true, lowercase: true },
    description: { type: String, default: '' },
    totalSemesters: { type: Number, default: 1, min: 1 },
    semesters: [
      {
        semesterNumber: { type: Number, required: true },
        title: { type: String, default: '' },
        subjectIds: [{ type: Schema.Types.ObjectId, ref: 'Subject' }],
      },
    ],
    subjectId: { type: Schema.Types.ObjectId, ref: 'Subject' },
    subject: { type: String, trim: true, default: '' },
    subjectIds: [{ type: Schema.Types.ObjectId, ref: 'Subject' }],
    subjects: [{ type: String, trim: true }],
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category' },
    instructorIds: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    thumbnailUrl: { type: String, default: '' },
    pricing: {
      isFree: { type: Boolean, default: false },
      price: { type: Number, default: 0, min: 0 },
      offerPrice: { type: Number, default: 0, min: 0 },
      currency: { type: String, default: 'INR' },
    },
    level: {
      type: String,
      enum: ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'],
      default: 'BEGINNER',
    },
    status: {
      type: String,
      enum: Object.values(CourseStatus),
      default: CourseStatus.DRAFT,
      index: true,
    },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

CourseSchema.index({ instituteId: 1, slug: 1 }, { unique: true, partialFilterExpression: { isDeleted: false } });

export const Course = mongoose.models.Course || mongoose.model<ICourse>('Course', CourseSchema);
