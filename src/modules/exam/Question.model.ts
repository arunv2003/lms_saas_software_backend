import mongoose, { Document, Schema, Types } from 'mongoose';

export enum QuestionType {
  MCQ = 'MCQ',
  MULTI_SELECT = 'MULTI_SELECT',
  TRUE_FALSE = 'TRUE_FALSE',
  SHORT_ANSWER = 'SHORT_ANSWER',
}

export enum QuestionDifficulty {
  EASY = 'EASY',
  MEDIUM = 'MEDIUM',
  HARD = 'HARD',
}

export interface IQuestionOption {
  id: string;
  text: string;
  isCorrect: boolean;
}

export interface IQuestion extends Document {
  instituteId: Types.ObjectId;
  courseId?: Types.ObjectId;
  questionText: string;
  type: QuestionType;
  options: IQuestionOption[];
  correctBooleanAnswer?: boolean;
  correctShortAnswers?: string[];
  marks: number;
  negativeMarks: number;
  difficulty: QuestionDifficulty;
  category?: string;
  explanation?: string;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const QuestionSchema = new Schema<IQuestion>(
  {
    instituteId: { type: Schema.Types.ObjectId, ref: 'Institute', required: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: 'Course', index: true },
    questionText: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: Object.values(QuestionType),
      default: QuestionType.MCQ,
      index: true,
    },
    options: [
      {
        id: { type: String, required: true },
        text: { type: String, required: true },
        isCorrect: { type: Boolean, default: false },
      },
    ],
    correctBooleanAnswer: { type: Boolean },
    correctShortAnswers: [{ type: String, trim: true }],
    marks: { type: Number, default: 1, min: 1 },
    negativeMarks: { type: Number, default: 0, min: 0 },
    difficulty: {
      type: String,
      enum: Object.values(QuestionDifficulty),
      default: QuestionDifficulty.MEDIUM,
    },
    category: { type: String, default: 'General' },
    explanation: { type: String, default: '' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

export const Question = mongoose.model<IQuestion>('Question', QuestionSchema);
