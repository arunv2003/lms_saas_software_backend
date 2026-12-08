import mongoose, { Document, Schema, Types } from 'mongoose';

export enum SubmissionStatus {
  SUBMITTED = 'SUBMITTED',
  GRADED = 'GRADED',
  RETURNED = 'RETURNED',
}

export interface IAssignmentSubmission extends Document {
  instituteId: Types.ObjectId;
  assignmentId: Types.ObjectId;
  studentId: Types.ObjectId;
  submissionText?: string;
  fileUrls: string[];
  marksAwarded?: number;
  feedback?: string;
  status: SubmissionStatus;
  submittedAt: Date;
  gradedAt?: Date;
  gradedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const AssignmentSubmissionSchema = new Schema<IAssignmentSubmission>(
  {
    instituteId: { type: Schema.Types.ObjectId, ref: 'Institute', required: true, index: true },
    assignmentId: { type: Schema.Types.ObjectId, ref: 'Assignment', required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    submissionText: { type: String, default: '' },
    fileUrls: [{ type: String }],
    marksAwarded: { type: Number, min: 0 },
    feedback: { type: String, default: '' },
    status: {
      type: String,
      enum: Object.values(SubmissionStatus),
      default: SubmissionStatus.SUBMITTED,
      index: true,
    },
    submittedAt: { type: Date, default: Date.now },
    gradedAt: { type: Date },
    gradedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

AssignmentSubmissionSchema.index({ assignmentId: 1, studentId: 1 }, { unique: true });

export const AssignmentSubmission = mongoose.model<IAssignmentSubmission>(
  'AssignmentSubmission',
  AssignmentSubmissionSchema
);

export interface IDoubtDiscussion extends Document {
  instituteId: Types.ObjectId;
  courseId: Types.ObjectId;
  studentId: Types.ObjectId;
  instructorId?: Types.ObjectId;
  question: string;
  responses: Array<{
    senderId: Types.ObjectId;
    senderRole: string;
    message: string;
    createdAt: Date;
  }>;
  status: 'OPEN' | 'RESOLVED';
  createdAt: Date;
  updatedAt: Date;
}

const DoubtDiscussionSchema = new Schema<IDoubtDiscussion>(
  {
    instituteId: { type: Schema.Types.ObjectId, ref: 'Institute', required: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    instructorId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    question: { type: String, required: true },
    responses: [
      {
        senderId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        senderRole: { type: String, required: true },
        message: { type: String, required: true },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    status: { type: String, enum: ['OPEN', 'RESOLVED'], default: 'OPEN', index: true },
  },
  { timestamps: true }
);

export const DoubtDiscussion = mongoose.model<IDoubtDiscussion>(
  'DoubtDiscussion',
  DoubtDiscussionSchema
);
