import { Request, Response, NextFunction } from 'express';
import { studentService } from './student.service.js';
import { sendResponse, AppError } from '../../utils/apiResponse.js';

export class StudentController {
  private getUserId(req: Request): string {
    return req.user?.userId || req.user?._id?.toString() || '';
  }

  private getInstituteId(req: Request): string {
    return req.user?.instituteId?.toString() || '';
  }

  // 1. Dashboard
  getDashboard = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await studentService.getDashboard(this.getUserId(req), this.getInstituteId(req));
      sendResponse(res, 200, 'Student dashboard retrieved successfully.', data);
    } catch (err) {
      next(err);
    }
  };

  // 2. Enrolled Courses
  getEnrolledCourses = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const courses = await studentService.getEnrolledCourses(this.getUserId(req), this.getInstituteId(req));
      sendResponse(res, 200, 'Enrolled courses retrieved successfully.', courses);
    } catch (err) {
      next(err);
    }
  };

  // 2b. Course Catalog
  getCatalogCourses = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const catalog = await studentService.getCatalogCourses(this.getUserId(req), this.getInstituteId(req));
      sendResponse(res, 200, 'Course catalog retrieved successfully.', catalog);
    } catch (err) {
      next(err);
    }
  };

  // 3. Course Curriculum & Details
  getCourseCurriculum = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await studentService.getCourseCurriculum(
        req.params.courseId as string,
        this.getUserId(req),
        this.getInstituteId(req)
      );
      sendResponse(res, 200, 'Course curriculum retrieved successfully.', data);
    } catch (err) {
      next(err);
    }
  };

  // 4. Lesson Content
  getLessonContent = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await studentService.getLessonContent(
        req.params.lessonId as string,
        this.getUserId(req),
        this.getInstituteId(req)
      );
      sendResponse(res, 200, 'Lesson content retrieved successfully.', data);
    } catch (err) {
      next(err);
    }
  };

  // 5. Progress Tracking
  trackLessonProgress = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await studentService.trackLessonProgress(
        req.params.lessonId as string,
        this.getUserId(req),
        this.getInstituteId(req),
        req.body
      );
      sendResponse(res, 200, 'Progress updated successfully.', result);
    } catch (err) {
      next(err);
    }
  };

  // 6. Continue Learning
  getContinueLearning = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await studentService.getContinueLearning(this.getUserId(req), this.getInstituteId(req));
      sendResponse(res, 200, 'Continue learning status retrieved successfully.', data);
    } catch (err) {
      next(err);
    }
  };

  // 7. Live Classes
  getLiveClasses = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const classes = await studentService.getLiveClasses(this.getUserId(req), this.getInstituteId(req));
      sendResponse(res, 200, 'Live classes retrieved successfully.', classes);
    } catch (err) {
      next(err);
    }
  };

  // 8. Assignments & Submissions
  getAssignments = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const assignments = await studentService.getAssignments(this.getUserId(req), this.getInstituteId(req));
      sendResponse(res, 200, 'Assignments retrieved successfully.', assignments);
    } catch (err) {
      next(err);
    }
  };

  submitAssignment = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const submission = await studentService.submitAssignment(
        req.params.assignmentId as string,
        this.getUserId(req),
        this.getInstituteId(req),
        req.body
      );
      sendResponse(res, 201, 'Assignment submitted successfully.', submission);
    } catch (err) {
      next(err);
    }
  };

  // 9. Exams & Quizzes
  getExams = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const exams = await studentService.getExams(this.getUserId(req), this.getInstituteId(req));
      sendResponse(res, 200, 'Exams retrieved successfully.', exams);
    } catch (err) {
      next(err);
    }
  };

  getExamRoom = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const room = await studentService.getExamRoom(
        req.params.examId as string,
        this.getUserId(req),
        this.getInstituteId(req)
      );
      sendResponse(res, 200, 'Exam questions retrieved successfully.', room);
    } catch (err) {
      next(err);
    }
  };

  submitExam = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const submission = await studentService.submitExam(
        req.params.examId as string,
        this.getUserId(req),
        this.getInstituteId(req),
        req.body.answers
      );
      sendResponse(res, 201, 'Exam submitted and graded successfully.', submission);
    } catch (err) {
      next(err);
    }
  };

  getExamResult = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await studentService.getExamResult(
        req.params.examId as string,
        this.getUserId(req),
        this.getInstituteId(req)
      );
      sendResponse(res, 200, 'Exam result retrieved successfully.', result);
    } catch (err) {
      next(err);
    }
  };

  // 10. Attendance History
  getAttendanceHistory = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await studentService.getAttendanceHistory(this.getUserId(req), this.getInstituteId(req));
      sendResponse(res, 200, 'Attendance history retrieved successfully.', data);
    } catch (err) {
      next(err);
    }
  };

  markAttendance = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await studentService.markAttendance(
        this.getUserId(req),
        this.getInstituteId(req),
        req.body?.remarks
      );
      sendResponse(res, 200, result.message, result);
    } catch (err) {
      next(err);
    }
  };

  // 11. Certificates
  getCertificates = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const certs = await studentService.getCertificates(this.getUserId(req), this.getInstituteId(req));
      sendResponse(res, 200, 'Certificates retrieved successfully.', certs);
    } catch (err) {
      next(err);
    }
  };

  // 12. Payment & Enrollment History
  getPaymentAndEnrollmentHistory = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await studentService.getPaymentAndEnrollmentHistory(
        this.getUserId(req),
        this.getInstituteId(req)
      );
      sendResponse(res, 200, 'Payment & enrollment history retrieved successfully.', data);
    } catch (err) {
      next(err);
    }
  };

  // 13. Course Reviews
  createCourseReview = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { rating, review } = req.body;
      const rev = await studentService.createCourseReview(
        req.params.courseId as string,
        this.getUserId(req),
        this.getInstituteId(req),
        rating,
        review
      );
      sendResponse(res, 201, 'Review submitted successfully.', rev);
    } catch (err) {
      next(err);
    }
  };

  getCourseReviews = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const reviews = await studentService.getCourseReviews(
        req.params.courseId as string,
        this.getInstituteId(req)
      );
      sendResponse(res, 200, 'Course reviews retrieved successfully.', reviews);
    } catch (err) {
      next(err);
    }
  };

  // 14. Doubts & Discussions
  getDoubtDiscussions = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const doubts = await studentService.getDoubtDiscussions(this.getUserId(req), this.getInstituteId(req));
      sendResponse(res, 200, 'Doubt discussions retrieved successfully.', doubts);
    } catch (err) {
      next(err);
    }
  };

  createDoubt = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const doubt = await studentService.createDoubt(
        this.getUserId(req),
        this.getInstituteId(req),
        req.body
      );
      sendResponse(res, 201, 'Doubt inquiry posted successfully.', doubt);
    } catch (err) {
      next(err);
    }
  };

  // 15. Notifications
  getNotifications = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const notifs = await studentService.getNotifications(this.getUserId(req), this.getInstituteId(req));
      sendResponse(res, 200, 'Notifications retrieved successfully.', notifs);
    } catch (err) {
      next(err);
    }
  };

  // 16. Profile Settings
  getProfile = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const profile = await studentService.getProfile(this.getUserId(req));
      sendResponse(res, 200, 'Profile retrieved successfully.', profile);
    } catch (err) {
      next(err);
    }
  };

  updateProfile = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const profile = await studentService.updateProfile(this.getUserId(req), req.body);
      sendResponse(res, 200, 'Profile updated successfully.', profile);
    } catch (err) {
      next(err);
    }
  };
}

export const studentController = new StudentController();
