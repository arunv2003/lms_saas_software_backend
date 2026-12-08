import { z } from 'zod';

export const enrollmentSchema = z.object({
  body: z.object({
    studentId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid student ID').optional(),
    studentIds: z.array(z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid student ID')).optional(),
    courseId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid course ID').optional(),
    batchId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid batch ID').optional(),
  }),
});
