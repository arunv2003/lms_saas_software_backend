import { Router } from 'express';
import { teacherController } from './teacher.controller.js';
import { authenticate } from '../../middleware/auth.js';
import { authorize } from '../../middleware/rbac.js';
import { requireTenant } from '../../middleware/tenant.js';
import { validate } from '../../middleware/validate.js';
import { upload } from '../../middleware/upload.js';
import { UserRole } from '../../constants/roles.js';
import {
  createChapterSchema,
  updateChapterSchema,
  createLessonSchema,
  updateLessonSchema,
  scheduleLiveClassSchema,
  markAttendanceSchema,
  createAssignmentSchema,
  gradeSubmissionSchema,
  createQuestionSchema,
  createExamSchema,
  replyDoubtSchema,
  createAnnouncementSchema,
} from './teacher.validation.js';

export const teacherRoutes = Router();

// Global Teacher Protection: Authenticated, valid tenant, and authorized role
teacherRoutes.use(
  authenticate,
  authorize(UserRole.TEACHER, UserRole.INSTITUTE_ADMIN, UserRole.SUPER_ADMIN),
  requireTenant
);

// 1. Dashboard & Overview
teacherRoutes.get('/dashboard', teacherController.getDashboard);

// 2. Assigned Courses & Curriculum
teacherRoutes.get('/courses', teacherController.getAssignedCourses);
teacherRoutes.get('/courses/:courseId/chapters', teacherController.getChapters);
teacherRoutes.post('/chapters', validate(createChapterSchema), teacherController.createChapter);
teacherRoutes.patch('/chapters/:id', validate(updateChapterSchema), teacherController.updateChapter);
teacherRoutes.delete('/chapters/:id', teacherController.deleteChapter);

// 3. Lessons & Study Materials
teacherRoutes.get('/chapters/:chapterId/lessons', teacherController.getLessons);
teacherRoutes.post('/lessons', validate(createLessonSchema), teacherController.createLesson);
teacherRoutes.patch('/lessons/:id', validate(updateLessonSchema), teacherController.updateLesson);
teacherRoutes.delete('/lessons/:id', teacherController.deleteLesson);
teacherRoutes.post('/upload', upload.single('file'), teacherController.uploadMaterial);

// 4. Assigned Batches & Attendance
teacherRoutes.get('/batches', teacherController.getAssignedBatches);
teacherRoutes.get('/batches/:batchId/students', teacherController.getBatchStudents);
teacherRoutes.get('/batches/:batchId/attendance', teacherController.getBatchAttendance);
teacherRoutes.post('/attendance', validate(markAttendanceSchema), teacherController.markAttendance);

// 5. Live Classes
teacherRoutes.get('/live-classes', teacherController.getLiveClasses);
teacherRoutes.post('/live-classes', validate(scheduleLiveClassSchema), teacherController.scheduleLiveClass);
teacherRoutes.patch('/live-classes/:id', teacherController.updateLiveClass);
teacherRoutes.delete('/live-classes/:id', teacherController.deleteLiveClass);

// 6. Assignments & Grading
teacherRoutes.get('/assignments', teacherController.getAssignments);
teacherRoutes.post('/assignments', validate(createAssignmentSchema), teacherController.createAssignment);
teacherRoutes.delete('/assignments/:id', teacherController.deleteAssignment);
teacherRoutes.get('/assignments/:assignmentId/submissions', teacherController.getAssignmentSubmissions);
teacherRoutes.post('/submissions/:id/grade', validate(gradeSubmissionSchema), teacherController.gradeSubmission);

// 7. Question Bank & Quizzes
teacherRoutes.get('/questions', teacherController.getQuestionBank);
teacherRoutes.post('/questions', validate(createQuestionSchema), teacherController.createQuestion);
teacherRoutes.patch('/questions/:id', teacherController.updateQuestion);
teacherRoutes.delete('/questions/:id', teacherController.deleteQuestion);

// 8. Exams & Assessments
teacherRoutes.get('/exams', teacherController.getExams);
teacherRoutes.post('/exams', validate(createExamSchema), teacherController.createExam);
teacherRoutes.patch('/exams/:id', teacherController.updateExam);
teacherRoutes.delete('/exams/:id', teacherController.deleteExam);

// 9. Student Progress Tracking
teacherRoutes.get('/courses/:courseId/progress', teacherController.getStudentProgress);

// 10. Doubts & Discussions
teacherRoutes.get('/doubts', teacherController.getDoubtDiscussions);
teacherRoutes.post('/doubts/:id/reply', validate(replyDoubtSchema), teacherController.replyDoubt);

// 11. Announcements
teacherRoutes.get('/announcements', teacherController.getAnnouncements);
teacherRoutes.post('/announcements', validate(createAnnouncementSchema), teacherController.createAnnouncement);

// 12. Performance Reports
teacherRoutes.get('/reports', teacherController.getTeacherReports);
