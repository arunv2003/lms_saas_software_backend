import mongoose, { Document, Schema, Types } from 'mongoose';

export enum ExamStatus {
  DRAFT = 'DRAFT',
  SCHEDULED = 'SCHEDULED',
  ACTIVE = 'ACTIVE',
  COMPLETED = 'COMPLETED',
}

export enum ResultPublishType {
  IMMEDIATE = 'IMMEDIATE',
  MANUAL = 'MANUAL',
  SCHEDULED = 'SCHEDULED',
}

export interface IExam extends Document {
  instituteId: Types.ObjectId;
  title: string;
  description?: string;
  courseId?: Types.ObjectId;
  batchId?: Types.ObjectId;
  subjectId?: Types.ObjectId;
  hasPractical?: boolean;
  theoryMarks?: number;
  practicalMarks?: number;
  durationMinutes: number;
  totalMarks: number;
  passingMarks: number;
  startDateTime: Date;
  endDateTime: Date;
  status: ExamStatus;
  questionIds: Types.ObjectId[];
  isRandomQuestions: boolean;
  questionPoolCount?: number;
  maxAttempts: number;
  resultPublishType: ResultPublishType;
  resultsReleaseDate?: Date;
  isResultsPublished: boolean;
  gracePeriodMinutes: number;
  assignmentUploadAllowed: boolean;
  instructions?: string;
  createdBy: Types.ObjectId;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const ExamSchema = new Schema<IExam>(
  {
    instituteId: { type: Schema.Types.ObjectId, ref: 'Institute', required: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    courseId: { type: Schema.Types.ObjectId, ref: 'Course', index: true },
    batchId: { type: Schema.Types.ObjectId, ref: 'Batch', index: true },
    subjectId: { type: Schema.Types.ObjectId, ref: 'Subject', index: true },
    hasPractical: { type: Boolean, default: false },
    theoryMarks: { type: Number },
    practicalMarks: { type: Number, default: 0 },
    durationMinutes: { type: Number, required: true, min: 1 },
    totalMarks: { type: Number, required: true, min: 1 },
    passingMarks: { type: Number, required: true, min: 1 },
    startDateTime: { type: Date, required: true },
    endDateTime: { type: Date, required: true },
    status: {
      type: String,
      enum: Object.values(ExamStatus),
      default: ExamStatus.DRAFT,
      index: true,
    },
    questionIds: [{ type: Schema.Types.ObjectId, ref: 'Question' }],
    isRandomQuestions: { type: Boolean, default: false },
    questionPoolCount: { type: Number, min: 1 },
    maxAttempts: { type: Number, default: 1, min: 1 },
    resultPublishType: {
      type: String,
      enum: Object.values(ResultPublishType),
      default: ResultPublishType.IMMEDIATE,
    },
    resultsReleaseDate: { type: Date },
    isResultsPublished: { type: Boolean, default: false },
    gracePeriodMinutes: { type: Number, default: 2, min: 0 },
    assignmentUploadAllowed: { type: Boolean, default: false },
    instructions: { type: String, default: '' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

export const Exam = mongoose.model<IExam>('Exam', ExamSchema);
