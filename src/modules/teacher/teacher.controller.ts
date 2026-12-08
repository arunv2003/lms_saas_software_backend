import { Request, Response, NextFunction } from 'express';
import { teacherService } from './teacher.service.js';
import { sendResponse, AppError } from '../../utils/apiResponse.js';

export class TeacherController {
  private getUserId(req: Request): string {
    return req.user?.userId || req.user?._id?.toString() || '';
  }

  private getInstituteId(req: Request): string {
    return req.user?.instituteId?.toString() || '';
  }

  // 1. Dashboard
  getDashboard = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await teacherService.getDashboard(this.getUserId(req), this.getInstituteId(req), req.user!.role);
      sendResponse(res, 200, 'Teacher dashboard retrieved successfully.', data);
    } catch (err) {
      next(err);
    }
  };

  // 2. Assigned Courses
  getAssignedCourses = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const courses = await teacherService.getAssignedCourses(
        this.getUserId(req),
        this.getInstituteId(req),
        req.user!.role
      );
      sendResponse(res, 200, 'Assigned courses retrieved successfully.', courses);
    } catch (err) {
      next(err);
    }
  };

  // 3. Chapters
  getChapters = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const chapters = await teacherService.getChapters(
        req.params.courseId as string,
        this.getUserId(req),
        this.getInstituteId(req),
        req.user!.role
      );
      sendResponse(res, 200, 'Chapters retrieved successfully.', chapters);
    } catch (err) {
      next(err);
    }
  };

  createChapter = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const chapter = await teacherService.createChapter(
        req.body,
        this.getUserId(req),
        this.getInstituteId(req),
        req.user!.role
      );
      sendResponse(res, 201, 'Chapter created successfully.', chapter);
    } catch (err) {
      next(err);
    }
  };

  updateChapter = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const chapter = await teacherService.updateChapter(
        req.params.id as string,
        req.body,
        this.getUserId(req),
        this.getInstituteId(req),
        req.user!.role
      );
      sendResponse(res, 200, 'Chapter updated successfully.', chapter);
    } catch (err) {
      next(err);
    }
  };

  deleteChapter = async (req: Request, res: Response, next: NextFunction) => {
    try {
      await teacherService.deleteChapter(
        req.params.id as string,
        this.getUserId(req),
        this.getInstituteId(req),
        req.user!.role
      );
      sendResponse(res, 200, 'Chapter deleted successfully.', null);
    } catch (err) {
      next(err);
    }
  };

  // 4. Lessons
  getLessons = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const lessons = await teacherService.getLessons(
        req.params.chapterId as string,
        this.getUserId(req),
        this.getInstituteId(req),
        req.user!.role
      );
      sendResponse(res, 200, 'Lessons retrieved successfully.', lessons);
    } catch (err) {
      next(err);
    }
  };

  createLesson = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const lesson = await teacherService.createLesson(
        req.body,
        this.getUserId(req),
        this.getInstituteId(req),
        req.user!.role
      );
      sendResponse(res, 201, 'Lesson created successfully.', lesson);
    } catch (err) {
      next(err);
    }
  };

  updateLesson = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const lesson = await teacherService.updateLesson(
        req.params.id as string,
        req.body,
        this.getUserId(req),
        this.getInstituteId(req),
        req.user!.role
      );
      sendResponse(res, 200, 'Lesson updated successfully.', lesson);
    } catch (err) {
      next(err);
    }
  };

  deleteLesson = async (req: Request, res: Response, next: NextFunction) => {
    try {
      await teacherService.deleteLesson(
        req.params.id as string,
        this.getUserId(req),
        this.getInstituteId(req),
        req.user!.role
      );
      sendResponse(res, 200, 'Lesson deleted successfully.', null);
    } catch (err) {
      next(err);
    }
  };

  // 5. File Upload (Videos, PDFs, Documents)
  uploadMaterial = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.file) {
        throw new AppError('No file uploaded or file was rejected.', 400);
      }
      const fileUrl = `/uploads/${req.file.filename}`;
      sendResponse(res, 200, 'File uploaded successfully.', {
        url: fileUrl,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        sizeBytes: req.file.size,
      });
    } catch (err) {
      next(err);
    }
  };

  // 6. Assigned Batches
  getAssignedBatches = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const batches = await teacherService.getAssignedBatches(
        this.getUserId(req),
        this.getInstituteId(req),
        req.user!.role
      );
      sendResponse(res, 200, 'Assigned batches retrieved successfully.', batches);
    } catch (err) {
      next(err);
    }
  };

  // 7. Live Classes
  getLiveClasses = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const classes = await teacherService.getLiveClasses(this.getUserId(req), this.getInstituteId(req));
      sendResponse(res, 200, 'Live classes retrieved successfully.', classes);
    } catch (err) {
      next(err);
    }
  };

  scheduleLiveClass = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const liveClass = await teacherService.scheduleLiveClass(
        req.body,
        this.getUserId(req),
        this.getInstituteId(req)
      );
      sendResponse(res, 201, 'Live class scheduled successfully.', liveClass);
    } catch (err) {
      next(err);
    }
  };

  updateLiveClass = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const liveClass = await teacherService.updateLiveClass(
        req.params.id as string,
        req.body,
        this.getUserId(req),
        this.getInstituteId(req)
      );
      sendResponse(res, 200, 'Live class updated successfully.', liveClass);
    } catch (err) {
      next(err);
    }
  };

  deleteLiveClass = async (req: Request, res: Response, next: NextFunction) => {
    try {
      await teacherService.deleteLiveClass(req.params.id as string, this.getUserId(req), this.getInstituteId(req));
      sendResponse(res, 200, 'Live class cancelled/deleted successfully.', null);
    } catch (err) {
      next(err);
    }
  };

  // 8. Attendance Marking
  getBatchStudents = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const students = await teacherService.getBatchStudents(req.params.batchId as string, this.getInstituteId(req));
      sendResponse(res, 200, 'Batch students retrieved successfully.', students);
    } catch (err) {
      next(err);
    }
  };

  getBatchAttendance = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const date = (req.query.date as string) || new Date().toISOString().split('T')[0];
      const attendance = await teacherService.getBatchAttendance(
        req.params.batchId as string,
        date,
        this.getInstituteId(req)
      );
      sendResponse(res, 200, 'Attendance record retrieved successfully.', attendance);
    } catch (err) {
      next(err);
    }
  };

  markAttendance = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { batchId, date, records } = req.body;
      const attendance = await teacherService.markAttendance(
        batchId,
        date,
        records,
        this.getUserId(req),
        this.getInstituteId(req)
      );
      sendResponse(res, 200, 'Attendance marked successfully.', attendance);
    } catch (err) {
      next(err);
    }
  };

  // 9. Assignments
  getAssignments = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const assignments = await teacherService.getAssignments(this.getUserId(req), this.getInstituteId(req));
      sendResponse(res, 200, 'Assignments retrieved successfully.', assignments);
    } catch (err) {
      next(err);
    }
  };

  createAssignment = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const assignment = await teacherService.createAssignment(
        req.body,
        this.getUserId(req),
        this.getInstituteId(req)
      );
      sendResponse(res, 201, 'Assignment created successfully.', assignment);
    } catch (err) {
      next(err);
    }
  };

  deleteAssignment = async (req: Request, res: Response, next: NextFunction) => {
    try {
      await teacherService.deleteAssignment(req.params.id as string, this.getUserId(req), this.getInstituteId(req));
      sendResponse(res, 200, 'Assignment deleted successfully.', null);
    } catch (err) {
      next(err);
    }
  };

  getAssignmentSubmissions = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const subs = await teacherService.getAssignmentSubmissions(
        req.params.assignmentId as string,
        this.getUserId(req),
        this.getInstituteId(req)
      );
      sendResponse(res, 200, 'Submissions retrieved successfully.', subs);
    } catch (err) {
      next(err);
    }
  };

  gradeSubmission = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { marksAwarded, feedback } = req.body;
      const graded = await teacherService.gradeSubmission(
        req.params.id as string,
        marksAwarded,
        feedback,
        this.getUserId(req),
        this.getInstituteId(req)
      );
      sendResponse(res, 200, 'Submission graded successfully.', graded);
    } catch (err) {
      next(err);
    }
  };

  // 10. Question Bank
  getQuestionBank = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const questions = await teacherService.getQuestionBank(this.getUserId(req), this.getInstituteId(req));
      sendResponse(res, 200, 'Question bank retrieved successfully.', questions);
    } catch (err) {
      next(err);
    }
  };

  createQuestion = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const question = await teacherService.createQuestion(
        req.body,
        this.getUserId(req),
        this.getInstituteId(req)
      );
      sendResponse(res, 201, 'Question created successfully.', question);
    } catch (err) {
      next(err);
    }
  };

  updateQuestion = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const question = await teacherService.updateQuestion(
        req.params.id as string,
        req.body,
        this.getUserId(req),
        this.getInstituteId(req)
      );
      sendResponse(res, 200, 'Question updated successfully.', question);
    } catch (err) {
      next(err);
    }
  };

  deleteQuestion = async (req: Request, res: Response, next: NextFunction) => {
    try {
      await teacherService.deleteQuestion(req.params.id as string, this.getUserId(req), this.getInstituteId(req));
      sendResponse(res, 200, 'Question deleted successfully.', null);
    } catch (err) {
      next(err);
    }
  };

  // 11. Online Exams & Assessments
  getExams = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const exams = await teacherService.getExams(this.getUserId(req), this.getInstituteId(req));
      sendResponse(res, 200, 'Exams retrieved successfully.', exams);
    } catch (err) {
      next(err);
    }
  };

  createExam = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const exam = await teacherService.createExam(
        req.body,
        this.getUserId(req),
        this.getInstituteId(req)
      );
      sendResponse(res, 201, 'Exam created successfully.', exam);
    } catch (err) {
      next(err);
    }
  };

  updateExam = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const exam = await teacherService.updateExam(
        req.params.id as string,
        req.body,
        this.getUserId(req),
        this.getInstituteId(req)
      );
      sendResponse(res, 200, 'Exam updated successfully.', exam);
    } catch (err) {
      next(err);
    }
  };

  deleteExam = async (req: Request, res: Response, next: NextFunction) => {
    try {
      await teacherService.deleteExam(req.params.id as string, this.getUserId(req), this.getInstituteId(req));
      sendResponse(res, 200, 'Exam deleted successfully.', null);
    } catch (err) {
      next(err);
    }
  };

  // 12. Student Progress
  getStudentProgress = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const progress = await teacherService.getStudentProgress(
        req.params.courseId as string,
        this.getUserId(req),
        this.getInstituteId(req),
        req.user!.role
      );
      sendResponse(res, 200, 'Student progress retrieved successfully.', progress);
    } catch (err) {
      next(err);
    }
  };

  // 13. Doubt Discussions
  getDoubtDiscussions = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const doubts = await teacherService.getDoubtDiscussions(this.getUserId(req), this.getInstituteId(req));
      sendResponse(res, 200, 'Doubt inquiries retrieved successfully.', doubts);
    } catch (err) {
      next(err);
    }
  };

  replyDoubt = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { message, markResolved } = req.body;
      const doubt = await teacherService.replyDoubt(
        req.params.id as string,
        message,
        markResolved,
        this.getUserId(req),
        this.getInstituteId(req)
      );
      sendResponse(res, 200, 'Reply posted successfully.', doubt);
    } catch (err) {
      next(err);
    }
  };

  // 14. Announcements & Notifications
  getAnnouncements = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const announcements = await teacherService.getAnnouncements(this.getInstituteId(req));
      sendResponse(res, 200, 'Announcements retrieved successfully.', announcements);
    } catch (err) {
      next(err);
    }
  };

  createAnnouncement = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const announcement = await teacherService.createAnnouncement(req.body, this.getInstituteId(req));
      sendResponse(res, 201, 'Announcement posted successfully.', announcement);
    } catch (err) {
      next(err);
    }
  };

  // 15. Reports & Performance
  getTeacherReports = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const reports = await teacherService.getTeacherReports(this.getUserId(req), this.getInstituteId(req));
      sendResponse(res, 200, 'Teacher reports retrieved successfully.', reports);
    } catch (err) {
      next(err);
    }
  };
}

export const teacherController = new TeacherController();
