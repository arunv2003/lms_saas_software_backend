import mongoose, { Document, Schema, Types } from 'mongoose';

export enum BatchStatus {
  UPCOMING = 'UPCOMING',
  ACTIVE = 'ACTIVE',
  COMPLETED = 'COMPLETED',
  ARCHIVED = 'ARCHIVED',
}

export interface IBatch extends Document {
  instituteId: Types.ObjectId;
  name: string;
  code: string;
  courseId?: Types.ObjectId;
  semester?: number;
  academicYear?: string;
  section?: string;
  startDate: Date;
  endDate: Date;
  classTeacherId?: Types.ObjectId;
  status: BatchStatus;
  maxStudents: number;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const BatchSchema = new Schema<IBatch>(
  {
    instituteId: { type: Schema.Types.ObjectId, ref: 'Institute', required: true, index: true },
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, trim: true },
    courseId: { type: Schema.Types.ObjectId, ref: 'Course', index: true },
    semester: { type: Number, default: 1 },
    academicYear: { type: String, default: '' },
    section: { type: String, default: '' },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    classTeacherId: { type: Schema.Types.ObjectId, ref: 'User' },
    status: {
      type: String,
      enum: Object.values(BatchStatus),
      default: BatchStatus.ACTIVE,
      index: true,
    },
    maxStudents: { type: Number, default: 60 },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

BatchSchema.index({ instituteId: 1, code: 1 }, { unique: true, partialFilterExpression: { isDeleted: false } });

export const Batch = mongoose.models.Batch || mongoose.model<IBatch>('Batch', BatchSchema);
