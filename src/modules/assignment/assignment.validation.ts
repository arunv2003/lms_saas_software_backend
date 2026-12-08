import { z } from 'zod';

export const createAssignmentSchema = z.object({
  title: z.string().min(2, 'Title is required'),
  description: z.string().optional(),
  dueDate: z.string().or(z.date()),
  maxScore: z.number().min(1).default(100),
  courseId: z.string().optional(),
  batchId: z.string().optional(),
  attachmentUrls: z.array(z.string()).optional(),
});

export const submitAssignmentSchema = z.object({
  submissionContent: z.string().optional(),
  attachmentUrls: z.array(z.string()).min(1, 'At least one attachment file is required'),
});

export const gradeAssignmentSchema = z.object({
  score: z.number().min(0),
  feedback: z.string().optional(),
});
