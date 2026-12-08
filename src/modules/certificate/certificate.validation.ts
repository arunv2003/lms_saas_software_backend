import { z } from 'zod';

export const issueCertificateSchema = z.object({
  studentId: z.string().min(1, 'Student ID is required'),
  courseId: z.string().min(1, 'Course ID is required'),
  certificateUrl: z.string().url('Valid certificate URL is required'),
});
