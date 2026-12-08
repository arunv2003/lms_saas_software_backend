import type { Request, Response, NextFunction } from 'express';
import { instituteService } from './institute.service.js';
import { sendResponse, AppError } from '../../utils/apiResponse.js';
import { UserRole } from '../../constants/roles.js';

export class InstituteController {
  private getInstituteId(req: Request): string {
    const id = req.user?.instituteId?.toString() || req.params.instituteId;
    if (!id) throw new AppError('Institute context is required.', 400);
    return id;
  }

  // 1. Dashboard
  async getDashboard(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await instituteService.getDashboardOverview(this.getInstituteId(req));
      sendResponse(res, 200, 'Institute dashboard overview retrieved.', data);
    } catch (error) {
      next(error);
    }
  }

  // 2. Profile & Branding
  async getProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await instituteService.getProfile(this.getInstituteId(req));
      sendResponse(res, 200, 'Institute profile retrieved.', { institute: data });
    } catch (error) {
      next(error);
    }
  }

  async updateProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await instituteService.updateProfile(this.getInstituteId(req), req.body);
      sendResponse(res, 200, 'Institute profile and branding updated.', { institute: data });
    } catch (error) {
      next(error);
    }
  }

  // 3. Teachers / Faculty & Staff
  async getTeachers(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await instituteService.getMembers(
        this.getInstituteId(req),
        [UserRole.TEACHER, UserRole.STAFF],
        {
          page: req.query.page ? parseInt(req.query.page as string, 10) : 1,
          limit: req.query.limit ? parseInt(req.query.limit as string, 10) : 10,
          search: req.query.search as string,
          status: req.query.status as string,
        }
      );
      sendResponse(res, 200, 'Teachers retrieved successfully.', result);
    } catch (error) {
      next(error);
    }
  }

  // 4. Students
  async getStudents(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await instituteService.getMembers(this.getInstituteId(req), UserRole.STUDENT, {
        page: req.query.page ? parseInt(req.query.page as string, 10) : 1,
        limit: req.query.limit ? parseInt(req.query.limit as string, 10) : 10,
        search: req.query.search as string,
        status: req.query.status as string,
      });
      sendResponse(res, 200, 'Students retrieved successfully.', result);
    } catch (error) {
      next(error);
    }
  }

  async getStudentDetails(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await instituteService.getStudentDetails(
        this.getInstituteId(req),
        req.params.id as string
      );
      sendResponse(res, 200, 'Student details retrieved successfully.', data);
    } catch (error) {
      next(error);
    }
  }

  // 5. Parents
  async getParents(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await instituteService.getMembers(this.getInstituteId(req), UserRole.PARENT, {
        page: req.query.page ? parseInt(req.query.page as string, 10) : 1,
        limit: req.query.limit ? parseInt(req.query.limit as string, 10) : 10,
        search: req.query.search as string,
        status: req.query.status as string,
      });
      sendResponse(res, 200, 'Parents retrieved successfully.', result);
    } catch (error) {
      next(error);
    }
  }

  async updateMember(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const updated = await instituteService.updateMember(
        this.getInstituteId(req),
        req.params.id as string,
        req.body
      );
      sendResponse(res, 200, 'Member details updated.', { user: updated });
    } catch (error) {
      next(error);
    }
  }

  async deleteMember(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const memberId = req.params.id as string;
      const currentUserId = (req.user as any)?._id?.toString();

      if (currentUserId && currentUserId === memberId) {
        throw new AppError('You cannot delete your own active account.', 400);
      }

      await instituteService.deleteMember(this.getInstituteId(req), memberId);
      sendResponse(res, 200, 'Member deleted successfully.');
    } catch (error) {
      next(error);
    }
  }

  // 6. Courses
  async getCourses(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const courses = await instituteService.getCourses(this.getInstituteId(req), {
        search: req.query.search as string,
        status: req.query.status as string,
      });
      sendResponse(res, 200, 'Courses retrieved.', { courses });
    } catch (error) {
      next(error);
    }
  }

  async createCourse(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const course = await instituteService.createCourse(this.getInstituteId(req), req.body);
      sendResponse(res, 201, 'Course created successfully.', { course });
    } catch (error) {
      next(error);
    }
  }

  async updateCourse(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const course = await instituteService.updateCourse(
        this.getInstituteId(req),
        req.params.id as string,
        req.body
      );
      sendResponse(res, 200, 'Course updated successfully.', { course });
    } catch (error) {
      next(error);
    }
  }

  async deleteCourse(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await instituteService.deleteCourse(this.getInstituteId(req), req.params.id as string);
      sendResponse(res, 200, 'Course deleted.');
    } catch (error) {
      next(error);
    }
  }

  // 7. Batches
  async getBatches(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const batches = await instituteService.getBatches(this.getInstituteId(req));
      sendResponse(res, 200, 'Batches retrieved.', { batches });
    } catch (error) {
      next(error);
    }
  }

  async createBatch(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const batch = await instituteService.createBatch(this.getInstituteId(req), req.body);
      sendResponse(res, 201, 'Batch created successfully.', { batch });
    } catch (error) {
      next(error);
    }
  }

  async updateBatch(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const batch = await instituteService.updateBatch(
        this.getInstituteId(req),
        req.params.id as string,
        req.body
      );
      sendResponse(res, 200, 'Batch updated.', { batch });
    } catch (error) {
      next(error);
    }
  }

  async deleteBatch(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await instituteService.deleteBatch(this.getInstituteId(req), req.params.id as string);
      sendResponse(res, 200, 'Batch deleted.');
    } catch (error) {
      next(error);
    }
  }

  // 8. Subjects
  async getSubjects(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const subjects = await instituteService.getSubjects(this.getInstituteId(req));
      sendResponse(res, 200, 'Subjects retrieved.', { subjects });
    } catch (error) {
      next(error);
    }
  }

  async createSubject(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const subject = await instituteService.createSubject(this.getInstituteId(req), req.body);
      sendResponse(res, 201, 'Subject created.', { subject });
    } catch (error) {
      next(error);
    }
  }

  async updateSubject(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const subject = await instituteService.updateSubject(
        this.getInstituteId(req),
        req.params.id as string,
        req.body
      );
      sendResponse(res, 200, 'Subject updated.', { subject });
    } catch (error) {
      next(error);
    }
  }

  async deleteSubject(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await instituteService.deleteSubject(this.getInstituteId(req), req.params.id as string);
      sendResponse(res, 200, 'Subject deleted.');
    } catch (error) {
      next(error);
    }
  }

  // 9. Enrollments
  async getEnrollments(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const enrollments = await instituteService.getEnrollments(this.getInstituteId(req), {
        batchId: req.query.batchId as string,
        courseId: req.query.courseId as string,
      });
      sendResponse(res, 200, 'Enrollments retrieved.', { enrollments });
    } catch (error) {
      next(error);
    }
  }

  async enrollStudent(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const enrollment = await instituteService.enrollStudent(this.getInstituteId(req), req.body);
      sendResponse(res, 201, 'Student enrolled successfully.', { enrollment });
    } catch (error) {
      next(error);
    }
  }

  // 10. Attendance
  async getAttendance(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const record = await instituteService.getAttendance(
        this.getInstituteId(req),
        req.query.batchId as string,
        req.query.date as string
      );
      sendResponse(res, 200, 'Attendance record retrieved.', { attendance: record });
    } catch (error) {
      next(error);
    }
  }

  async markAttendance(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const record = await instituteService.markAttendance(
        this.getInstituteId(req),
        req.user!._id.toString(),
        req.body
      );
      sendResponse(res, 200, 'Attendance marked successfully.', { attendance: record });
    } catch (error) {
      next(error);
    }
  }

  async getStudentAttendanceReport(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const report = await instituteService.getStudentAttendanceReport(
        this.getInstituteId(req),
        {
          studentSearch: req.query.studentSearch as string,
          studentUserId: req.query.studentUserId as string,
          batchId: req.query.batchId as string,
          courseId: req.query.courseId as string,
          session: req.query.session as string,
          fromDate: req.query.fromDate as string,
          toDate: req.query.toDate as string,
        }
      );
      sendResponse(res, 200, 'Student attendance report retrieved.', { report });
    } catch (error) {
      next(error);
    }
  }

  async getStaffAttendance(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const date = (req.query.date as string) || new Date().toISOString().split('T')[0];
      const result = await instituteService.getStaffAttendance(this.getInstituteId(req), date);
      sendResponse(res, 200, 'Staff attendance retrieved.', result);
    } catch (error) {
      next(error);
    }
  }

  async markStaffAttendance(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await instituteService.markStaffAttendance(
        this.getInstituteId(req),
        req.user!._id.toString(),
        req.body
      );
      sendResponse(res, 200, 'Staff attendance updated successfully.', { attendance: result });
    } catch (error) {
      next(error);
    }
  }

  async getStaffAttendanceReport(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const report = await instituteService.getStaffAttendanceReport(
        this.getInstituteId(req),
        {
          staffSearch: req.query.staffSearch as string,
          staffUserId: req.query.staffUserId as string,
          fromDate: req.query.fromDate as string,
          toDate: req.query.toDate as string,
        }
      );
      sendResponse(res, 200, 'Staff attendance report retrieved.', { report });
    } catch (error) {
      next(error);
    }
  }

  // 11. Exams
  async getExams(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const exams = await instituteService.getExams(this.getInstituteId(req));
      sendResponse(res, 200, 'Exams retrieved.', { exams });
    } catch (error) {
      next(error);
    }
  }

  async createExam(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const exam = await instituteService.createExam(
        this.getInstituteId(req),
        req.user!._id.toString(),
        req.body
      );
      sendResponse(res, 201, 'Exam scheduled successfully.', { exam });
    } catch (error) {
      next(error);
    }
  }

  async deleteExam(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await instituteService.deleteExam(this.getInstituteId(req), req.params.id as string);
      sendResponse(res, 200, 'Exam deleted.');
    } catch (error) {
      next(error);
    }
  }

  async getExamMarks(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await instituteService.getExamMarks(this.getInstituteId(req), req.params.id as string);
      sendResponse(res, 200, 'Exam marks data retrieved.', data);
    } catch (error) {
      next(error);
    }
  }

  async uploadExamMarks(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const marksData = req.body.marks || [];
      const updated = await instituteService.uploadExamMarks(
        this.getInstituteId(req),
        req.params.id as string,
        req.user!._id.toString(),
        marksData
      );
      sendResponse(res, 200, 'Exam marks recorded successfully.', { updatedCount: updated.length });
    } catch (error) {
      next(error);
    }
  }

  // 12. Assignments
  async getAssignments(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const assignments = await instituteService.getAssignments(this.getInstituteId(req));
      sendResponse(res, 200, 'Assignments retrieved.', { assignments });
    } catch (error) {
      next(error);
    }
  }

  async createAssignment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const assignment = await instituteService.createAssignment(
        this.getInstituteId(req),
        req.user!._id.toString(),
        req.body
      );
      sendResponse(res, 201, 'Assignment created successfully.', { assignment });
    } catch (error) {
      next(error);
    }
  }

  async deleteAssignment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await instituteService.deleteAssignment(this.getInstituteId(req), req.params.id as string);
      sendResponse(res, 200, 'Assignment deleted.');
    } catch (error) {
      next(error);
    }
  }

  async getAssignmentMarks(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await instituteService.getAssignmentMarks(this.getInstituteId(req), req.params.id as string);
      sendResponse(res, 200, 'Assignment marks data retrieved.', data);
    } catch (error) {
      next(error);
    }
  }

  async uploadAssignmentMarks(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const marksData = req.body.marks || [];
      const updated = await instituteService.uploadAssignmentMarks(
        this.getInstituteId(req),
        req.params.id as string,
        req.user!._id.toString(),
        marksData
      );
      sendResponse(res, 200, 'Assignment marks recorded successfully.', { updatedCount: updated.length });
    } catch (error) {
      next(error);
    }
  }

  // 13. Certificates
  async getCertificates(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const certificates = await instituteService.getCertificates(this.getInstituteId(req));
      sendResponse(res, 200, 'Certificates retrieved.', { certificates });
    } catch (error) {
      next(error);
    }
  }

  async issueCertificate(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const certificate = await instituteService.issueCertificate(this.getInstituteId(req), req.body);
      sendResponse(res, 201, 'Certificate issued successfully.', { certificate });
    } catch (error) {
      next(error);
    }
  }

  // 14. Fees & Payments
  async getFeeStructures(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const feeStructures = await instituteService.getFeeStructures(this.getInstituteId(req));
      sendResponse(res, 200, 'Fee structures retrieved.', { feeStructures });
    } catch (error) {
      next(error);
    }
  }

  async createFeeStructure(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const feeStructure = await instituteService.createFeeStructure(this.getInstituteId(req), req.body);
      sendResponse(res, 201, 'Fee structure created.', { feeStructure });
    } catch (error) {
      next(error);
    }
  }

  async getFeePayments(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const payments = await instituteService.getFeePayments(this.getInstituteId(req));
      sendResponse(res, 200, 'Fee payments retrieved.', { payments });
    } catch (error) {
      next(error);
    }
  }

  async recordFeePayment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const payment = await instituteService.recordFeePayment(this.getInstituteId(req), req.body);
      sendResponse(res, 201, 'Fee payment recorded successfully.', { payment });
    } catch (error) {
      next(error);
    }
  }

  // 15. Reports & Analytics
  async getAnalytics(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const analytics = await instituteService.getInstituteAnalytics(this.getInstituteId(req));
      sendResponse(res, 200, 'Institute analytics reports retrieved.', analytics);
    } catch (error) {
      next(error);
    }
  }

  // 16. Notifications & Announcements
  async getNotifications(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const notifications = await instituteService.getNotifications(this.getInstituteId(req));
      sendResponse(res, 200, 'Notifications retrieved.', { notifications });
    } catch (error) {
      next(error);
    }
  }

  async createAnnouncement(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const announcement = await instituteService.createAnnouncement(this.getInstituteId(req), req.body);
      sendResponse(res, 201, 'Announcement posted successfully.', { announcement });
    } catch (error) {
      next(error);
    }
  }

  // 17. CSV Export
  async exportStudentsCSV(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const csv = await instituteService.exportStudentsCSV(this.getInstituteId(req));
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="students-roster.csv"');
      res.status(200).send(csv);
    } catch (error) {
      next(error);
    }
  }
}

export const instituteController = new InstituteController();
