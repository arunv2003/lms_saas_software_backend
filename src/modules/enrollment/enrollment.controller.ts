import type { Request, Response, NextFunction } from 'express';
import { enrollmentService } from './enrollment.service.js';
import { sendResponse, AppError } from '../../utils/apiResponse.js';

export class EnrollmentController {
  private getInstituteId(req: Request): string {
    const id = req.user?.instituteId?.toString() || req.params.instituteId || (req as any).tenantId;
    if (!id) throw new AppError('Institute context is required.', 400);
    return id;
  }

  async getEnrollments(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const enrollments = await enrollmentService.getEnrollments(this.getInstituteId(req), {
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
      const enrollment = await enrollmentService.enrollStudent(this.getInstituteId(req), req.body);
      sendResponse(res, 201, 'Student enrolled successfully.', { enrollment });
    } catch (error) {
      next(error);
    }
  }
}

export const enrollmentController = new EnrollmentController();
