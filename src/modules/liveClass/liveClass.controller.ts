import type { Request, Response, NextFunction } from 'express';
import { liveClassService } from './liveClass.service.js';
import { sendResponse, AppError } from '../../utils/apiResponse.js';

export class LiveClassController {
  private getInstituteId(req: Request): string {
    const id = req.user?.instituteId?.toString() || req.params.instituteId || (req as any).tenantId;
    if (!id) throw new AppError('Institute context is required.', 400);
    return id;
  }

  async getLiveClasses(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const classes = await liveClassService.getLiveClasses(this.getInstituteId(req), {
        batchId: req.query.batchId as string,
        courseId: req.query.courseId as string,
        status: req.query.status as string,
      });
      sendResponse(res, 200, 'Live classes retrieved.', { liveClasses: classes });
    } catch (error) {
      next(error);
    }
  }

  async createLiveClass(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const liveClass = await liveClassService.createLiveClass(
        this.getInstituteId(req),
        req.user!._id.toString(),
        req.body
      );
      sendResponse(res, 201, 'Live class scheduled.', { liveClass });
    } catch (error) {
      next(error);
    }
  }

  async updateStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const liveClass = await liveClassService.updateLiveClassStatus(
        this.getInstituteId(req),
        req.params.id as string,
        req.body.status
      );
      sendResponse(res, 200, 'Live class status updated.', { liveClass });
    } catch (error) {
      next(error);
    }
  }
}

export const liveClassController = new LiveClassController();
