import type { Request, Response, NextFunction } from 'express';
import { attendanceService } from './attendance.service.js';
import { sendResponse, AppError } from '../../utils/apiResponse.js';

export class AttendanceController {
  private getInstituteId(req: Request): string {
    const id = req.user?.instituteId?.toString() || req.params.instituteId || (req as any).tenantId;
    if (!id) throw new AppError('Institute context is required.', 400);
    return id;
  }

  async getAttendance(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const record = await attendanceService.getAttendance(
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
      const record = await attendanceService.markAttendance(
        this.getInstituteId(req),
        req.user!._id.toString(),
        req.body
      );
      sendResponse(res, 200, 'Attendance marked successfully.', { attendance: record });
    } catch (error) {
      next(error);
    }
  }

  async getStudentReport(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const report = await attendanceService.getStudentAttendanceReport(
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
      const result = await attendanceService.getStaffAttendance(this.getInstituteId(req), date);
      sendResponse(res, 200, 'Staff attendance retrieved.', result);
    } catch (error) {
      next(error);
    }
  }

  async markStaffAttendance(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await attendanceService.markStaffAttendance(
        this.getInstituteId(req),
        req.user!._id.toString(),
        req.body
      );
      sendResponse(res, 200, 'Staff attendance updated successfully.', { attendance: result });
    } catch (error) {
      next(error);
    }
  }

  async getStaffReport(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const report = await attendanceService.getStaffAttendanceReport(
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
}

export const attendanceController = new AttendanceController();
