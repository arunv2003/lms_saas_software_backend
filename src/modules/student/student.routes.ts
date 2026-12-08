import { Router } from 'express';
import { studentController } from './student.controller.js';
import { authenticate } from '../../middleware/auth.js';
import { authorize } from '../../middleware/rbac.js';
import { requireTenant } from '../../middleware/tenant.js';
import { validate } from '../../middleware/validate.js';
import { UserRole } from '../../constants/roles.js';
import {
  trackLessonProgressSchema,
  submitAssignmentSchema,
  submitExamSchema,
  createCourseReviewSchema,
  createDoubtSchema,
  updateProfileSchema,
} from './student.validation.js';

export const studentRoutes = Router();

// Global Student Middleware: Must be authenticated, authorized, and scoped to active institute tenant
studentRoutes.use(
  authenticate,
  authorize(UserRole.STUDENT, UserRole.INSTITUTE_ADMIN, UserRole.SUPER_ADMIN),
  requireTenant
);

// 1. Dashboard & Learning Overview
studentRoutes.get('/dashboard', studentController.getDashboard);
studentRoutes.get('/continue-learning', studentController.getContinueLearning);

// 2. Enrolled Courses & Lesson Playback
studentRoutes.get('/courses', studentController.getEnrolledCourses);
studentRoutes.get('/catalog', studentController.getCatalogCourses);
studentRoutes.get('/courses/:courseId/curriculum', studentController.getCourseCurriculum);
studentRoutes.get('/lessons/:lessonId', studentController.getLessonContent);
studentRoutes.post('/lessons/:lessonId/progress', validate(trackLessonProgressSchema), studentController.trackLessonProgress);

// 3. Live Classes
studentRoutes.get('/live-classes', studentController.getLiveClasses);

// 4. Assignments & Submissions
studentRoutes.get('/assignments', studentController.getAssignments);
studentRoutes.post('/assignments/:assignmentId/submit', validate(submitAssignmentSchema), studentController.submitAssignment);

// 5. Online Exams, Quizzes & Results
studentRoutes.get('/exams', studentController.getExams);
studentRoutes.get('/exams/:examId/room', studentController.getExamRoom);
studentRoutes.post('/exams/:examId/submit', validate(submitExamSchema), studentController.submitExam);
studentRoutes.get('/exams/:examId/result', studentController.getExamResult);

// 6. Attendance & Certificates
studentRoutes.get('/attendance', studentController.getAttendanceHistory);
studentRoutes.post('/attendance/mark', studentController.markAttendance);
studentRoutes.get('/certificates', studentController.getCertificates);

// 7. Payment & Enrollment History
studentRoutes.get('/history', studentController.getPaymentAndEnrollmentHistory);

// 8. Reviews & Ratings
studentRoutes.get('/courses/:courseId/reviews', studentController.getCourseReviews);
studentRoutes.post('/courses/:courseId/reviews', validate(createCourseReviewSchema), studentController.createCourseReview);

// 9. Doubts & Discussion Forum
studentRoutes.get('/doubts', studentController.getDoubtDiscussions);
studentRoutes.post('/doubts', validate(createDoubtSchema), studentController.createDoubt);

// 10. Notifications
studentRoutes.get('/notifications', studentController.getNotifications);

// 11. Profile Settings
studentRoutes.get('/profile', studentController.getProfile);
studentRoutes.patch('/profile', validate(updateProfileSchema), studentController.updateProfile);
