import { z } from 'zod';
import { LessonContentType } from '../course/ChapterAndLesson.model.js';
import { QuestionType } from '../exam/Question.model.js';
import { AttendanceStatus } from '../attendance/Attendance.model.js';
import { ExamStatus } from '../exam/Exam.model.js';
import { NotificationType } from '../communication/Notification.model.js';

export const createChapterSchema = z.object({
  body: z.object({
    courseId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid course ID'),
    title: z.string().min(2).max(120),
    description: z.string().optional(),
    orderIndex: z.number().int().min(0).default(0),
  }),
});

export const updateChapterSchema = z.object({
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/),
  }),
  body: z.object({
    title: z.string().min(2).max(120).optional(),
    description: z.string().optional(),
    orderIndex: z.number().int().min(0).optional(),
    isPublished: z.boolean().optional(),
  }),
});

export const createLessonSchema = z.object({
  body: z.object({
    courseId: z.string().regex(/^[0-9a-fA-F]{24}$/),
    chapterId: z.string().regex(/^[0-9a-fA-F]{24}$/),
    title: z.string().min(2).max(150),
    contentType: z.enum([
      LessonContentType.VIDEO,
      LessonContentType.DOCUMENT,
      LessonContentType.QUIZ,
      LessonContentType.LINK,
    ]),
    videoUrl: z.string().optional().or(z.literal('')),
    videoDurationSeconds: z.number().int().min(0).optional(),
    documentUrl: z.string().optional().or(z.literal('')),
    externalLink: z.string().optional().or(z.literal('')),
    isFreePreview: z.boolean().default(false),
    orderIndex: z.number().int().min(0).default(0),
  }),
});

export const updateLessonSchema = z.object({
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/),
  }),
  body: z.object({
    title: z.string().min(2).max(150).optional(),
    contentType: z.enum([
      LessonContentType.VIDEO,
      LessonContentType.DOCUMENT,
      LessonContentType.QUIZ,
      LessonContentType.LINK,
    ]).optional(),
    videoUrl: z.string().optional().or(z.literal('')),
    videoDurationSeconds: z.number().int().min(0).optional(),
    documentUrl: z.string().optional().or(z.literal('')),
    externalLink: z.string().optional().or(z.literal('')),
    isFreePreview: z.boolean().optional(),
    orderIndex: z.number().int().min(0).optional(),
  }),
});

export const scheduleLiveClassSchema = z.object({
  body: z.object({
    courseId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
    batchId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
    title: z.string().min(3).max(120),
    description: z.string().optional(),
    scheduledStartTime: z.string(),
    scheduledEndTime: z.string(),
    meetingLink: z.string(),
    platform: z.enum(['JITSI', 'ZOOM', 'GOOGLE_MEET', 'CUSTOM']).default('JITSI'),
  }),
});

export const markAttendanceSchema = z.object({
  body: z.object({
    batchId: z.string().regex(/^[0-9a-fA-F]{24}$/),
    date: z.string(),
    records: z.array(
      z.object({
        studentId: z.string().regex(/^[0-9a-fA-F]{24}$/),
        status: z.enum([
          AttendanceStatus.PRESENT,
          AttendanceStatus.ABSENT,
          AttendanceStatus.LATE,
          AttendanceStatus.EXCUSED,
        ]),
        remarks: z.string().optional(),
      })
    ),
  }),
});

export const createAssignmentSchema = z.object({
  body: z.object({
    courseId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
    batchId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
    title: z.string().min(3).max(150),
    description: z.string().default(''),
    dueDate: z.string(),
    maxScore: z.number().min(1).default(100),
    attachmentUrls: z.array(z.string()).optional(),
  }),
});

export const gradeSubmissionSchema = z.object({
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/),
  }),
  body: z.object({
    marksAwarded: z.number().min(0),
    feedback: z.string().max(1000).optional(),
  }),
});

export const createQuestionSchema = z.object({
  body: z.object({
    courseId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
    questionText: z.string().min(3),
    type: z.enum([
      QuestionType.MCQ,
      QuestionType.MULTI_SELECT,
      QuestionType.TRUE_FALSE,
      QuestionType.SHORT_ANSWER,
    ]),
    options: z
      .array(
        z.object({
          id: z.string(),
          text: z.string(),
          isCorrect: z.boolean().default(false),
        })
      )
      .default([]),
    marks: z.number().min(1).default(1),
    explanation: z.string().optional(),
  }),
});

export const createExamSchema = z.object({
  body: z.object({
    title: z.string().min(3).max(150),
    courseId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
    batchId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
    durationMinutes: z.number().min(5).default(60),
    totalMarks: z.number().min(1).default(100),
    passingMarks: z.number().min(1).default(40),
    startDateTime: z.string(),
    endDateTime: z.string(),
    status: z.enum([
      ExamStatus.DRAFT,
      ExamStatus.SCHEDULED,
      ExamStatus.ACTIVE,
      ExamStatus.COMPLETED,
    ]).default(ExamStatus.SCHEDULED),
  }),
});

export const replyDoubtSchema = z.object({
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/),
  }),
  body: z.object({
    message: z.string().min(1).max(2000),
    markResolved: z.boolean().optional(),
  }),
});

export const createAnnouncementSchema = z.object({
  body: z.object({
    title: z.string().min(3).max(150),
    message: z.string().min(5).max(3000),
    type: z.enum([
      NotificationType.INFO,
      NotificationType.ALERT,
      NotificationType.REMINDER,
      NotificationType.ANNOUNCEMENT,
    ]).default(NotificationType.ANNOUNCEMENT),
  }),
});
