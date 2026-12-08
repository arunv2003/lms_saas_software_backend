import type { Request, Response, NextFunction } from 'express';
import { batchService } from './batch.service.js';
import { sendResponse, AppError } from '../../utils/apiResponse.js';

export class BatchController {
  private getInstituteId(req: Request): string {
    const id = req.user?.instituteId?.toString() || req.params.instituteId || (req as any).tenantId;
    if (!id) throw new AppError('Institute context is required.', 400);
    return id;
  }

  // Batches
  async getBatches(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const batches = await batchService.getBatches(this.getInstituteId(req));
      sendResponse(res, 200, 'Batches retrieved.', { batches });
    } catch (error) {
      next(error);
    }
  }

  async getBatchById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const batch = await batchService.getBatchById(this.getInstituteId(req), req.params.id as string);
      sendResponse(res, 200, 'Batch retrieved.', { batch });
    } catch (error) {
      next(error);
    }
  }

  async createBatch(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const batch = await batchService.createBatch(this.getInstituteId(req), req.body);
      sendResponse(res, 201, 'Batch created successfully.', { batch });
    } catch (error) {
      next(error);
    }
  }

  async updateBatch(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const batch = await batchService.updateBatch(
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
      await batchService.deleteBatch(this.getInstituteId(req), req.params.id as string);
      sendResponse(res, 200, 'Batch deleted.');
    } catch (error) {
      next(error);
    }
  }

  // Subjects
  async getSubjects(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const subjects = await batchService.getSubjects(this.getInstituteId(req));
      sendResponse(res, 200, 'Subjects retrieved.', { subjects });
    } catch (error) {
      next(error);
    }
  }

  async createSubject(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const subject = await batchService.createSubject(this.getInstituteId(req), req.body);
      sendResponse(res, 201, 'Subject created.', { subject });
    } catch (error) {
      next(error);
    }
  }

  async updateSubject(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const subject = await batchService.updateSubject(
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
      await batchService.deleteSubject(this.getInstituteId(req), req.params.id as string);
      sendResponse(res, 200, 'Subject deleted.');
    } catch (error) {
      next(error);
    }
  }
}

export const batchController = new BatchController();
