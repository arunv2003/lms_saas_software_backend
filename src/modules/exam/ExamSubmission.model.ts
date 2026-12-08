import mongoose, { Document, Schema, Types } from 'mongoose';
import { QuestionType } from './Question.model.js';

export enum SubmissionState {
  IN_PROGRESS = 'IN_PROGRESS',
  SUBMITTED = 'SUBMITTED',
  AUTO_SUBMITTED = 'AUTO_SUBMITTED',
  EVALUATED = 'EVALUATED',
}

export interface ISubmissionAnswer {
  questionId: Types.ObjectId;
  questionType: QuestionType;
  selectedOptionIds?: string[];
  booleanAnswer?: boolean;
  textAnswer?: string;
  attachmentUrls?: string[];
  isCorrect?: boolean;
  marksAwarded: number;
  teacherFeedback?: string;
  isManuallyGraded?: boolean;
}

export interface IGradingAuditLog {
  action: string;
  performedBy: Types.ObjectId;
  previousScore: number;
  newScore: number;
  reason?: string;
  timestamp: Date;
}

export interface IExamSubmission extends Document {
  instituteId: Types.ObjectId;
  studentId: Types.ObjectId;
  examId: Types.ObjectId;
  courseId?: Types.ObjectId;
  batchId?: Types.ObjectId;
  subjectId?: Types.ObjectId;
  attemptNumber: number;
  startedAt: Date;
  deadline: Date;
  submittedAt?: Date;
  timeSpentSeconds: number;
  status: SubmissionState;
  isResultsReleased: boolean;
  answers: ISubmissionAnswer[];
  theoryScore?: number;
  practicalScore?: number;
  totalScore: number;
  maxScore: number;
  percentage: number;
  passed: boolean;
  gradedBy?: Types.ObjectId;
  gradedAt?: Date;
  auditTrail: IGradingAuditLog[];
  createdAt: Date;
  updatedAt: Date;
}

const ExamSubmissionSchema = new Schema<IExamSubmission>(
  {
    instituteId: { type: Schema.Types.ObjectId, ref: 'Institute', required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    examId: { type: Schema.Types.ObjectId, ref: 'Exam', required: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: 'Course', index: true },
    batchId: { type: Schema.Types.ObjectId, ref: 'Batch', index: true },
    subjectId: { type: Schema.Types.ObjectId, ref: 'Subject', index: true },
    attemptNumber: { type: Number, default: 1, min: 1 },
    startedAt: { type: Date, default: Date.now },
    deadline: { type: Date, default: () => new Date(Date.now() + 3600000) },
    submittedAt: { type: Date },
    timeSpentSeconds: { type: Number, default: 0 },
    status: {
      type: String,
      enum: Object.values(SubmissionState),
      default: SubmissionState.IN_PROGRESS,
      index: true,
    },
    isResultsReleased: { type: Boolean, default: false },
    answers: [
      {
        questionId: { type: Schema.Types.ObjectId, ref: 'Question', required: true },
        questionType: {
          type: String,
          enum: Object.values(QuestionType),
          default: QuestionType.MCQ,
        },
        selectedOptionIds: [{ type: String }],
        booleanAnswer: { type: Boolean },
        textAnswer: { type: String, trim: true },
        attachmentUrls: [{ type: String }],
        isCorrect: { type: Boolean, default: false },
        marksAwarded: { type: Number, default: 0 },
        teacherFeedback: { type: String, default: '' },
        isManuallyGraded: { type: Boolean, default: false },
      },
    ],
    theoryScore: { type: Number, default: 0 },
    practicalScore: { type: Number, default: 0 },
    totalScore: { type: Number, required: true, default: 0 },
    maxScore: { type: Number, required: true },
    percentage: { type: Number, default: 0 },
    passed: { type: Boolean, default: false },
    gradedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    gradedAt: { type: Date },
    auditTrail: [
      {
        action: { type: String, required: true },
        performedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        previousScore: { type: Number, required: true },
        newScore: { type: Number, required: true },
        reason: { type: String, default: '' },
        timestamp: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

ExamSubmissionSchema.index(
  { instituteId: 1, studentId: 1, examId: 1, attemptNumber: 1 },
  { unique: true }
);

export const ExamSubmission = mongoose.model<IExamSubmission>('ExamSubmission', ExamSubmissionSchema);
