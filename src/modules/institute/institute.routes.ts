import { Router } from 'express';
import { instituteController } from './institute.controller.js';
import { authenticate } from '../../middleware/auth.js';
import { authorize } from '../../middleware/rbac.js';
import { requireTenant } from '../../middleware/tenant.js';
import { validate } from '../../middleware/validate.js';
import { UserRole } from '../../constants/roles.js';
import {
  updateBrandingSchema,
  batchSchema,
  subjectSchema,
  courseSchema,
  enrollmentSchema,
  attendanceMarkSchema,
  examSchema,
  assignmentSchema,
  certificateSchema,
  feeStructureSchema,
  feePaymentSchema,
  announcementSchema,
} from './institute.validation.js';

const router = Router();

// Strict Auth & Tenant Isolation: only Institute Admin & Super Admin with verified tenant scope
router.use(authenticate, authorize(UserRole.INSTITUTE_ADMIN, UserRole.SUPER_ADMIN), requireTenant);

// 1. Dashboard
router.get('/dashboard', (req, res, next) => instituteController.getDashboard(req, res, next));

// 2. Profile & Branding
router.get('/profile', (req, res, next) => instituteController.getProfile(req, res, next));
router.put(
  '/profile',
  validate(updateBrandingSchema),
  (req, res, next) => instituteController.updateProfile(req, res, next)
);

// 3, 4, 5. Teachers, Students, Parents Management
router.get('/teachers', (req, res, next) => instituteController.getTeachers(req, res, next));
router.get('/students', (req, res, next) => instituteController.getStudents(req, res, next));
router.get('/parents', (req, res, next) => instituteController.getParents(req, res, next));
router.put('/members/:id', (req, res, next) => instituteController.updateMember(req, res, next));
router.delete('/members/:id', (req, res, next) => instituteController.deleteMember(req, res, next));
router.get('/students/export-csv', (req, res, next) => instituteController.exportStudentsCSV(req, res, next));
router.get('/students/:id', (req, res, next) => instituteController.getStudentDetails(req, res, next));

// 6. Courses
router.get('/courses', (req, res, next) => instituteController.getCourses(req, res, next));
router.post(
  '/courses',
  validate(courseSchema),
  (req, res, next) => instituteController.createCourse(req, res, next)
);
router.put('/courses/:id', (req, res, next) => instituteController.updateCourse(req, res, next));
router.delete('/courses/:id', (req, res, next) => instituteController.deleteCourse(req, res, next));

// 7. Batches & Classes
router.get('/batches', (req, res, next) => instituteController.getBatches(req, res, next));
router.post(
  '/batches',
  validate(batchSchema),
  (req, res, next) => instituteController.createBatch(req, res, next)
);
router.put('/batches/:id', (req, res, next) => instituteController.updateBatch(req, res, next));
router.delete('/batches/:id', (req, res, next) => instituteController.deleteBatch(req, res, next));

// 8. Subjects
router.get('/subjects', (req, res, next) => instituteController.getSubjects(req, res, next));
router.post(
  '/subjects',
  validate(subjectSchema),
  (req, res, next) => instituteController.createSubject(req, res, next)
);
router.put(
  '/subjects/:id',
  validate(subjectSchema),
  (req, res, next) => instituteController.updateSubject(req, res, next)
);
router.delete('/subjects/:id', (req, res, next) => instituteController.deleteSubject(req, res, next));

// 9. Enrollments
router.get('/enrollments', (req, res, next) => instituteController.getEnrollments(req, res, next));
router.post(
  '/enrollments',
  validate(enrollmentSchema),
  (req, res, next) => instituteController.enrollStudent(req, res, next)
);

// 10. Attendance
router.get('/attendance/student-report', (req, res, next) => instituteController.getStudentAttendanceReport(req, res, next));
router.get('/attendance/staff-report', (req, res, next) => instituteController.getStaffAttendanceReport(req, res, next));
router.get('/attendance/staff', (req, res, next) => instituteController.getStaffAttendance(req, res, next));
router.post('/attendance/staff', (req, res, next) => instituteController.markStaffAttendance(req, res, next));
router.get('/attendance', (req, res, next) => instituteController.getAttendance(req, res, next));
router.post(
  '/attendance',
  validate(attendanceMarkSchema),
  (req, res, next) => instituteController.markAttendance(req, res, next)
);

// 11. Exams & Assessments
router.get('/exams', (req, res, next) => instituteController.getExams(req, res, next));
router.post(
  '/exams',
  validate(examSchema),
  (req, res, next) => instituteController.createExam(req, res, next)
);
router.delete('/exams/:id', (req, res, next) => instituteController.deleteExam(req, res, next));
router.get('/exams/:id/marks', (req, res, next) => instituteController.getExamMarks(req, res, next));
router.post('/exams/:id/marks', (req, res, next) => instituteController.uploadExamMarks(req, res, next));

// 12. Assignments
router.get('/assignments', (req, res, next) => instituteController.getAssignments(req, res, next));
router.post(
  '/assignments',
  validate(assignmentSchema),
  (req, res, next) => instituteController.createAssignment(req, res, next)
);
router.delete('/assignments/:id', (req, res, next) => instituteController.deleteAssignment(req, res, next));
router.get('/assignments/:id/marks', (req, res, next) => instituteController.getAssignmentMarks(req, res, next));
router.post('/assignments/:id/marks', (req, res, next) => instituteController.uploadAssignmentMarks(req, res, next));

// 13. Certificates
router.get('/certificates', (req, res, next) => instituteController.getCertificates(req, res, next));
router.post(
  '/certificates',
  validate(certificateSchema),
  (req, res, next) => instituteController.issueCertificate(req, res, next)
);

// 14. Fees & Payments
router.get('/fees/structures', (req, res, next) => instituteController.getFeeStructures(req, res, next));
router.post(
  '/fees/structures',
  validate(feeStructureSchema),
  (req, res, next) => instituteController.createFeeStructure(req, res, next)
);
router.get('/fees/payments', (req, res, next) => instituteController.getFeePayments(req, res, next));
router.post(
  '/fees/payments',
  validate(feePaymentSchema),
  (req, res, next) => instituteController.recordFeePayment(req, res, next)
);

// 15. Reports & Analytics
router.get('/analytics', (req, res, next) => instituteController.getAnalytics(req, res, next));

// 16. Notifications & Announcements
router.get('/notifications', (req, res, next) => instituteController.getNotifications(req, res, next));
router.post(
  '/notifications',
  validate(announcementSchema),
  (req, res, next) => instituteController.createAnnouncement(req, res, next)
);

export const instituteRoutes = router;
