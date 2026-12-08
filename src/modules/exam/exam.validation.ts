import { z } from 'zod';
import { QuestionType, QuestionDifficulty } from './Question.model.js';
import { ResultPublishType, ExamStatus } from './Exam.model.js';

export const createQuestionSchema = z.object({
  body: z.object({
    courseId: z.string().optional(),
    questionText: z.string().min(3, 'Question text must be at least 3 characters long'),
    type: z.nativeEnum(QuestionType),
    options: z
      .array(
        z.object({
          id: z.string(),
          text: z.string().min(1, 'Option text is required'),
          isCorrect: z.boolean().default(false),
        })
      )
      .optional(),
    correctBooleanAnswer: z.boolean().optional(),
    correctShortAnswers: z.array(z.string()).optional(),
    marks: z.number().min(1).default(1),
    negativeMarks: z.number().min(0).default(0),
    difficulty: z.nativeEnum(QuestionDifficulty).default(QuestionDifficulty.MEDIUM),
    category: z.string().optional(),
    explanation: z.string().optional(),
  }),
});

export const createExamSchema = z.object({
  body: z.object({
    title: z.string().min(3, 'Exam title must be at least 3 characters long'),
    description: z.string().optional(),
    courseId: z.string().optional(),
    batchId: z.string().optional(),
    durationMinutes: z.number().min(1, 'Duration must be at least 1 minute'),
    totalMarks: z.number().min(1, 'Total marks must be at least 1'),
    passingMarks: z.number().min(1, 'Passing marks must be at least 1'),
    startDateTime: z.string().datetime(),
    endDateTime: z.string().datetime(),
    questionIds: z.array(z.string()).optional(),
    isRandomQuestions: z.boolean().default(false),
    questionPoolCount: z.number().optional(),
    maxAttempts: z.number().min(1).default(1),
    resultPublishType: z.nativeEnum(ResultPublishType).default(ResultPublishType.IMMEDIATE),
    resultsReleaseDate: z.string().datetime().optional(),
    gracePeriodMinutes: z.number().min(0).default(2),
    assignmentUploadAllowed: z.boolean().default(false),
    instructions: z.string().optional(),
  }),
});

export const submitExamSchema = z.object({
  body: z.object({
    answers: z.array(
      z.object({
        questionId: z.string(),
        selectedOptionIds: z.array(z.string()).optional(),
        booleanAnswer: z.boolean().optional(),
        textAnswer: z.string().optional(),
        attachmentUrls: z.array(z.string()).optional(),
      })
    ),
  }),
});

export const gradeDescriptiveAnswerSchema = z.object({
  body: z.object({
    marksAwarded: z.number().min(0),
    feedback: z.string().default(''),
  }),
});
