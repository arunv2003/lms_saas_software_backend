import type { Request, Response, NextFunction } from 'express';
import { feeService } from './fee.service.js';
import { sendResponse, AppError } from '../../utils/apiResponse.js';

export class FeeController {
  private getInstituteId(req: Request): string {
    const id = req.user?.instituteId?.toString() || req.params.instituteId || (req as any).tenantId;
    if (!id) throw new AppError('Institute context is required.', 400);
    return id;
  }

  async getFeeStructures(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const feeStructures = await feeService.getFeeStructures(this.getInstituteId(req));
      sendResponse(res, 200, 'Fee structures retrieved.', { feeStructures });
    } catch (error) {
      next(error);
    }
  }

  async createFeeStructure(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const feeStructure = await feeService.createFeeStructure(this.getInstituteId(req), req.body);
      sendResponse(res, 201, 'Fee structure created.', { feeStructure });
    } catch (error) {
      next(error);
    }
  }

  async getFeePayments(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const payments = await feeService.getFeePayments(this.getInstituteId(req));
      sendResponse(res, 200, 'Fee payments retrieved.', { payments });
    } catch (error) {
      next(error);
    }
  }

  async recordFeePayment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const payment = await feeService.recordFeePayment(this.getInstituteId(req), req.body);
      sendResponse(res, 201, 'Fee payment recorded successfully.', { payment });
    } catch (error) {
      next(error);
    }
  }
}

export const feeController = new FeeController();
