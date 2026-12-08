import { Request, Response, NextFunction } from 'express';
import { paymentService } from './payment.service.js';
import { sendResponse, AppError } from '../../utils/apiResponse.js';

export class PaymentController {
  async validateCoupon(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await paymentService.validateCoupon(
        req.body.code,
        req.body.amount
      );
      sendResponse(res, 200, 'Coupon validated successfully.', result);
    } catch (error) {
      next(error);
    }
  }

  // 1. Course Purchases
  async createCourseOrder(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await paymentService.createCourseOrder(
        (req as any).user.id,
        req.body.courseId,
        req.body.couponCode
      );
      sendResponse(res, 201, 'Course checkout order generated.', result);
    } catch (error) {
      next(error);
    }
  }

  async verifyCoursePayment(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await paymentService.verifyCoursePayment(
        (req as any).user.id,
        req.body
      );
      sendResponse(res, 200, result.message, result);
    } catch (error) {
      next(error);
    }
  }

  // 2. Institute Subscriptions
  async createSubscriptionOrder(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await paymentService.createSubscriptionOrder(
        (req as any).tenantId,
        req.body.planId,
        req.body.billingCycle,
        (req as any).user.id
      );
      sendResponse(res, 201, 'SaaS subscription order generated.', result);
    } catch (error) {
      next(error);
    }
  }

  async verifySubscriptionPayment(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await paymentService.verifySubscriptionPayment(
        (req as any).tenantId,
        req.body
      );
      sendResponse(res, 200, result.message, result);
    } catch (error) {
      next(error);
    }
  }

  // 3. Webhook Handling
  async handleWebhook(req: Request, res: Response, next: NextFunction) {
    try {
      const signature = req.headers['x-razorpay-signature'] as string;
      if (!signature) {
        throw new AppError('Missing x-razorpay-signature header.', 400);
      }

      // If express.json() is active, req.body is an object; serialize or raw buffer
      const rawBody = (req as any).rawBody || JSON.stringify(req.body);

      const result = await paymentService.handleWebhook(rawBody, signature, req.body);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  // 4. Payment History & Invoices
  async getStudentPaymentHistory(req: Request, res: Response, next: NextFunction) {
    try {
      const history = await paymentService.getStudentPaymentHistory((req as any).user.id);
      sendResponse(res, 200, 'Student payment history fetched.', history);
    } catch (error) {
      next(error);
    }
  }

  async getInstitutePaymentHistory(req: Request, res: Response, next: NextFunction) {
    try {
      const history = await paymentService.getInstitutePaymentHistory((req as any).tenantId);
      sendResponse(res, 200, 'Institute payment history fetched.', history);
    } catch (error) {
      next(error);
    }
  }

  async getInvoice(req: Request, res: Response, next: NextFunction) {
    try {
      const invoice = await paymentService.getInvoiceDetails(req.params.invoiceNumber as string);
      sendResponse(res, 200, 'Invoice details fetched.', invoice);
    } catch (error) {
      next(error);
    }
  }

  // 5. Revenue Analytics
  async getRevenueReports(req: Request, res: Response, next: NextFunction) {
    try {
      const user = (req as any).user;
      const instituteId = user?.role === 'SUPER_ADMIN' ? undefined : (req as any).tenantId;
      const reports = await paymentService.getRevenueReports(instituteId);
      sendResponse(res, 200, 'Revenue reports calculated.', reports);
    } catch (error) {
      next(error);
    }
  }
}

export const paymentController = new PaymentController();
