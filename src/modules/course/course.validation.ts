import { z } from 'zod';
import { CourseStatus } from './Course.model.js';

export const courseSchema = z.object({
  body: z.object({
    title: z.string().min(3).max(150),
    slug: z.string().min(3).max(100).regex(/^[a-z0-9-]+$/),
    description: z.string().optional(),
    totalSemesters: z.number().int().min(1).max(20).optional().default(1),
    semesters: z
      .array(
        z.object({
          semesterNumber: z.number().int().min(1),
          title: z.string().optional(),
          subjectIds: z.array(z.string().regex(/^[0-9a-fA-F]{24}$/)).optional(),
        })
      )
      .optional(),
    subjectId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
    subject: z.string().optional(),
    subjectIds: z.array(z.string().regex(/^[0-9a-fA-F]{24}$/)).optional(),
    subjects: z.array(z.string()).optional(),
    categoryId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
    instructorIds: z.array(z.string().regex(/^[0-9a-fA-F]{24}$/)).optional(),
    thumbnailUrl: z.string().url().optional().or(z.literal('')),
    pricing: z.object({
      isFree: z.boolean().default(false).optional(),
      price: z.number().min(0).default(0),
      offerPrice: z.number().min(0).default(0).optional(),
      currency: z.string().default('INR').optional(),
    }),
    level: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']).default('BEGINNER').optional(),
    status: z.enum([CourseStatus.DRAFT, CourseStatus.PUBLISHED, CourseStatus.ARCHIVED]).default(CourseStatus.PUBLISHED).optional(),
  }),
});
