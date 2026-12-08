import type { Request, Response, NextFunction } from 'express';
import { courseService } from './course.service.js';
import { sendResponse, AppError } from '../../utils/apiResponse.js';

export class CourseController {
  private getInstituteId(req: Request): string {
    const id = req.user?.instituteId?.toString() || req.params.instituteId || (req as any).tenantId;
    if (!id) throw new AppError('Institute context is required.', 400);
    return id;
  }

  async getCourses(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const courses = await courseService.getCourses(this.getInstituteId(req), {
        search: req.query.search as string,
        status: req.query.status as string,
      });
      sendResponse(res, 200, 'Courses retrieved.', { courses });
    } catch (error) {
      next(error);
    }
  }

  async getCourseById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const course = await courseService.getCourseById(this.getInstituteId(req), req.params.id as string);
      sendResponse(res, 200, 'Course retrieved.', { course });
    } catch (error) {
      next(error);
    }
  }

  async createCourse(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const course = await courseService.createCourse(this.getInstituteId(req), req.body);
      sendResponse(res, 201, 'Course created successfully.', { course });
    } catch (error) {
      next(error);
    }
  }

  async updateCourse(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const course = await courseService.updateCourse(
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
      await courseService.deleteCourse(this.getInstituteId(req), req.params.id as string);
      sendResponse(res, 200, 'Course deleted.');
    } catch (error) {
      next(error);
    }
  }
}

export const courseController = new CourseController();
