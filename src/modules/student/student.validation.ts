import { z } from 'zod';

export const trackLessonProgressSchema = z.object({
  params: z.object({
    lessonId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid lesson ID'),
  }),
  body: z.object({
    completed: z.boolean().optional(),
    lastWatchedSecond: z.number().min(0).optional(),
  }),
});

export const submitAssignmentSchema = z.object({
  params: z.object({
    assignmentId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid assignment ID'),
  }),
  body: z.object({
    submittedFileUrls: z.array(z.string()).min(1, 'At least one submitted file URL is required'),
    notes: z.string().max(2000).optional(),
  }),
});

export const submitExamSchema = z.object({
  params: z.object({
    examId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid exam ID'),
  }),
  body: z.object({
    answers: z.array(
      z.object({
        questionId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid question ID'),
        selectedOptionId: z.string().optional(),
        textAnswer: z.string().optional(),
      })
    ),
  }),
});

export const createCourseReviewSchema = z.object({
  params: z.object({
    courseId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid course ID'),
  }),
  body: z.object({
    rating: z.number().int().min(1).max(5),
    review: z.string().min(3).max(1000),
  }),
});

export const createDoubtSchema = z.object({
  body: z.object({
    courseId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid course ID'),
    title: z.string().min(3).max(150),
    description: z.string().min(5).max(3000),
  }),
});

export const updateProfileSchema = z.object({
  body: z.object({
    firstName: z.string().min(2).max(50).optional(),
    lastName: z.string().min(2).max(50).optional(),
    phone: z.string().optional(),
    avatarUrl: z.string().optional(),
  }),
});
