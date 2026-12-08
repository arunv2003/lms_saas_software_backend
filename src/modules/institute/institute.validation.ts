import { z } from 'zod';
import { NotificationType } from '../communication/Notification.model.js';
import { ExamStatus } from '../exam/Exam.model.js';

// Re-export schemas from dedicated modules
export { courseSchema } from '../course/course.validation.js';
export { batchSchema, subjectSchema } from '../batch/batch.validation.js';
export { attendanceMarkSchema } from '../attendance/attendance.validation.js';
export { enrollmentSchema } from '../enrollment/enrollment.validation.js';
export { feeStructureSchema, feePaymentSchema } from '../fee/fee.validation.js';

export const updateBrandingSchema = z.object({
  body: z.object({
    name: z.string().min(2).max(120).optional(),
    logoUrl: z.string().url().optional().or(z.literal('')),
    brandColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Brand color must be a valid hex code').optional(),
    bannerUrl: z.string().url().optional().or(z.literal('')),
    contact: z
      .object({
        email: z.string().email().optional(),
        phone: z.string().optional(),
        address: z.string().optional(),
        city: z.string().optional(),
        country: z.string().optional(),
      })
      .optional(),
    settings: z
      .object({
        enableParentPortal: z.boolean().optional(),
        enableLiveClass: z.boolean().optional(),
        allowSelfRegistration: z.boolean().optional(),
        studentIdPrefix: z.string().max(20).optional(),
        staffIdPrefix: z.string().max(20).optional(),
      })
      .optional(),
  }),
});

export const examSchema = z.object({
  body: z.object({
    title: z.string().min(3).max(120),
    courseId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
    batchId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
    subjectId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
    hasPractical: z.boolean().optional(),
    theoryMarks: z.number().int().min(0).optional(),
    practicalMarks: z.number().int().min(0).optional(),
    durationMinutes: z.number().int().min(5),
    totalMarks: z.number().int().min(1),
    passingMarks: z.number().int().min(1),
    startDateTime: z.string().datetime(),
    endDateTime: z.string().datetime(),
    status: z.enum([ExamStatus.DRAFT, ExamStatus.SCHEDULED, ExamStatus.ACTIVE, ExamStatus.COMPLETED]).optional(),
  }),
});

export const assignmentSchema = z.object({
  body: z.object({
    title: z.string().min(3).max(120),
    description: z.string().optional(),
    courseId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
    batchId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
    dueDate: z.string().datetime(),
    maxScore: z.number().int().min(1).default(100),
    attachmentUrls: z.array(z.string().url()).optional(),
  }),
});

export const certificateSchema = z.object({
  body: z.object({
    studentId: z.string().regex(/^[0-9a-fA-F]{24}$/),
    courseId: z.string().regex(/^[0-9a-fA-F]{24}$/),
    pdfUrl: z.string().url().optional(),
  }),
});

export const announcementSchema = z.object({
  body: z.object({
    title: z.string().min(2).max(150),
    message: z.string().min(2).max(2000),
    type: z.enum([NotificationType.INFO, NotificationType.ALERT, NotificationType.REMINDER, NotificationType.ANNOUNCEMENT]).default(NotificationType.ANNOUNCEMENT),
    userId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
  }),
});
