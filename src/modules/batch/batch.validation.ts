import { z } from 'zod';
import { BatchStatus } from './Batch.model.js';

export const batchSchema = z.object({
  body: z.object({
    name: z.string().min(2).max(100),
    code: z.string().min(2).max(30).regex(/^[A-Z0-9_-]+$/i),
    courseId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
    semester: z.number().int().min(1).max(20).optional().default(1),
    academicYear: z.string().optional(),
    section: z.string().optional(),
    startDate: z.string().min(1),
    endDate: z.string().min(1),
    classTeacherId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
    maxStudents: z.number().int().min(1).default(60),
    status: z.enum([BatchStatus.UPCOMING, BatchStatus.ACTIVE, BatchStatus.COMPLETED, BatchStatus.ARCHIVED]).optional(),
  }),
});

export const subjectSchema = z.object({
  body: z.object({
    name: z.string().min(2).max(100),
    code: z.string().min(2).max(30).regex(/^[A-Z0-9_-]+$/i),
    description: z.string().optional(),
    department: z.string().optional().default(''),
  }),
});
