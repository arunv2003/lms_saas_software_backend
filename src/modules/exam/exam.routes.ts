import { Router } from 'express';
import { examController, assessmentController } from './exam.controller.js';
import { authenticate } from '../../middleware/auth.js';
import { authorize } from '../../middleware/rbac.js';
import { requireTenant } from '../../middleware/tenant.js';
import { UserRole } from '../../constants/roles.js';

export const examRoutes = Router();
export const assessmentRoutes = examRoutes;

assessmentRoutes.use(authenticate);
assessmentRoutes.use(requireTenant);

// --- QUESTION BANK ---
assessmentRoutes.get(
  '/questions',
  authorize(UserRole.TEACHER, UserRole.INSTITUTE_ADMIN, UserRole.SUPER_ADMIN),
  assessmentController.getQuestions
);

assessmentRoutes.post(
  '/questions',
  authorize(UserRole.TEACHER, UserRole.INSTITUTE_ADMIN, UserRole.SUPER_ADMIN),
  assessmentController.createQuestion
);

assessmentRoutes.delete(
  '/questions/:questionId',
  authorize(UserRole.TEACHER, UserRole.INSTITUTE_ADMIN, UserRole.SUPER_ADMIN),
  assessmentController.deleteQuestion
);

// --- EXAM MANAGEMENT ---
assessmentRoutes.get(
  '/exams',
  authorize(UserRole.TEACHER, UserRole.INSTITUTE_ADMIN, UserRole.SUPER_ADMIN),
  assessmentController.getExams
);

assessmentRoutes.post(
  '/exams',
  authorize(UserRole.TEACHER, UserRole.INSTITUTE_ADMIN, UserRole.SUPER_ADMIN),
  assessmentController.createExam
);

assessmentRoutes.post(
  '/exams/:examId/publish',
  authorize(UserRole.TEACHER, UserRole.INSTITUTE_ADMIN, UserRole.SUPER_ADMIN),
  assessmentController.publishExamResults
);

assessmentRoutes.get(
  '/exams/:examId/analytics',
  authorize(UserRole.TEACHER, UserRole.INSTITUTE_ADMIN, UserRole.SUPER_ADMIN),
  assessmentController.getExamAnalytics
);

// --- STUDENT EXAM TAKING ---
assessmentRoutes.post(
  '/exams/:examId/start',
  authorize(UserRole.STUDENT, UserRole.INSTITUTE_ADMIN, UserRole.SUPER_ADMIN),
  assessmentController.startExamAttempt
);

assessmentRoutes.post(
  '/attempts/:submissionId/submit',
  authorize(UserRole.STUDENT, UserRole.INSTITUTE_ADMIN, UserRole.SUPER_ADMIN),
  assessmentController.submitExam
);

assessmentRoutes.get(
  '/attempts/:submissionId/result',
  authorize(UserRole.STUDENT, UserRole.TEACHER, UserRole.INSTITUTE_ADMIN, UserRole.SUPER_ADMIN),
  assessmentController.getStudentExamResult
);

// --- MANUAL GRADING & AUDIT TRAIL ---
assessmentRoutes.post(
  '/attempts/:submissionId/grade/:questionId',
  authorize(UserRole.TEACHER, UserRole.INSTITUTE_ADMIN, UserRole.SUPER_ADMIN),
  assessmentController.gradeDescriptiveAnswer
);
