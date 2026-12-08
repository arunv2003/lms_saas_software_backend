import { Request, Response, NextFunction } from 'express';
import { reportsService } from './reports.service.js';
import { sendResponse, AppError } from '../../utils/apiResponse.js';

export class ReportsController {
  private getInstituteId(req: Request): string {
    const instId =
      (req as any).tenantId ||
      (req as any).user?.instituteId?.toString() ||
      (req as any).tenant?._id?.toString();
    if (!instId && (req as any).user?.role !== 'SUPER_ADMIN') {
      throw new AppError('Forbidden: Tenant context required.', 403);
    }
    return instId || '';
  }

  private getUserId(req: Request): string {
    const id = (req as any).user?.id || (req as any).user?.userId || (req as any).user?._id?.toString();
    if (!id) throw new AppError('Unauthorized: Missing user identity.', 401);
    return id;
  }

  // 1. Super Admin Analytics
  async getSuperAdminReports(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await reportsService.getSuperAdminAnalytics();
      sendResponse(res, 200, 'Super admin platform reports fetched.', data);
    } catch (err) {
      next(err);
    }
  }

  // 2. Institute Admin Reports
  async getInstituteReports(req: Request, res: Response, next: NextFunction) {
    try {
      const filters = {
        courseId: req.query.courseId as string,
        startDate: req.query.startDate as string,
        endDate: req.query.endDate as string,
      };
      const data = await reportsService.getInstituteAnalytics(this.getInstituteId(req), filters);
      sendResponse(res, 200, 'Institute reports fetched.', data);
    } catch (err) {
      next(err);
    }
  }

  // 3. Teacher Reports
  async getTeacherReports(req: Request, res: Response, next: NextFunction) {
    try {
      const filters = {
        courseId: req.query.courseId as string,
        startDate: req.query.startDate as string,
        endDate: req.query.endDate as string,
      };
      const data = await reportsService.getTeacherAnalytics(
        this.getInstituteId(req),
        this.getUserId(req),
        filters
      );
      sendResponse(res, 200, 'Teacher reports fetched.', data);
    } catch (err) {
      next(err);
    }
  }

  // 4. CSV Export
  async exportReport(req: Request, res: Response, next: NextFunction) {
    try {
      const reportType = req.params.reportType as string;
      const filters = {
        courseId: req.query.courseId as string,
        startDate: req.query.startDate as string,
        endDate: req.query.endDate as string,
      };

      const csvContent = await reportsService.exportReportCSV(
        this.getInstituteId(req),
        reportType,
        filters
      );

      const filename = `lms-report-${reportType}-${new Date().toISOString().split('T')[0]}.csv`;
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.status(200).send(csvContent);
    } catch (err) {
      next(err);
    }
  }
}

export const reportsController = new ReportsController();
