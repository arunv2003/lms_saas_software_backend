import type { Request, Response, NextFunction } from 'express';
import { superAdminService } from './superAdmin.service.js';
import { sendResponse } from '../../utils/apiResponse.js';

export class SuperAdminController {
  async getDashboardStats(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const stats = await superAdminService.getDashboardStats();
      sendResponse(res, 200, 'Platform dashboard statistics retrieved.', stats);
    } catch (error) {
      next(error);
    }
  }

  async getInstitutes(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await superAdminService.getInstitutes({
        page: req.query.page ? parseInt(req.query.page as string, 10) : undefined,
        limit: req.query.limit ? parseInt(req.query.limit as string, 10) : undefined,
        search: req.query.search as string,
        status: req.query.status as string,
        sortBy: req.query.sortBy as string,
        sortOrder: req.query.sortOrder as any,
      });
      sendResponse(res, 200, 'Institutes retrieved successfully.', result);
    } catch (error) {
      next(error);
    }
  }

  async getInstituteById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await superAdminService.getInstituteById(req.params.id as string);
      sendResponse(res, 200, 'Institute details retrieved.', result);
    } catch (error) {
      next(error);
    }
  }

  async updateInstituteStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await superAdminService.updateInstituteStatus(
        req.params.id as string,
        req.body.status,
        req.user!._id.toString(),
        {
          notes: req.body.notes,
          extendTrialDays: req.body.extendTrialDays,
        }
      );
      sendResponse(res, 200, `Institute status updated to ${result.status}.`, { institute: result });
    } catch (error) {
      next(error);
    }
  }

  async updateInstituteEntitlements(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await superAdminService.updateInstituteEntitlements(
        req.params.id as string,
        req.body,
        req.user!._id.toString()
      );
      sendResponse(res, 200, 'Institute entitlements and compliance documents updated successfully.', {
        institute: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async updateInstitute(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const institute = await superAdminService.updateInstitute(
        req.params.id as string,
        req.body,
        req.user!._id.toString()
      );
      sendResponse(res, 200, 'Institute details updated successfully.', { institute });
    } catch (error) {
      next(error);
    }
  }

  async deleteInstitute(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await superAdminService.deleteInstitute(req.params.id as string, req.user!._id.toString());
      sendResponse(res, 200, 'Institute deleted successfully.');
    } catch (error) {
      next(error);
    }
  }

  // Subscription Plans
  async getSubscriptionPlans(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const plans = await superAdminService.getSubscriptionPlans();
      sendResponse(res, 200, 'Subscription plans retrieved.', { plans });
    } catch (error) {
      next(error);
    }
  }

  async createSubscriptionPlan(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const plan = await superAdminService.createSubscriptionPlan(req.body, req.user!._id.toString());
      sendResponse(res, 201, 'Subscription plan created successfully.', { plan });
    } catch (error) {
      next(error);
    }
  }

  async updateSubscriptionPlan(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const plan = await superAdminService.updateSubscriptionPlan(
        req.params.id as string,
        req.body,
        req.user!._id.toString()
      );
      sendResponse(res, 200, 'Subscription plan updated.', { plan });
    } catch (error) {
      next(error);
    }
  }

  async deleteSubscriptionPlan(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await superAdminService.deleteSubscriptionPlan(req.params.id as string, req.user!._id.toString());
      sendResponse(res, 200, 'Subscription plan deleted.');
    } catch (error) {
      next(error);
    }
  }

  // Platform Users
  async getPlatformUsers(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await superAdminService.getPlatformUsers({
        page: req.query.page ? parseInt(req.query.page as string, 10) : undefined,
        limit: req.query.limit ? parseInt(req.query.limit as string, 10) : undefined,
        search: req.query.search as string,
        role: req.query.role as string,
        status: req.query.status as string,
        instituteId: req.query.instituteId as string,
      });
      sendResponse(res, 200, 'Platform users retrieved.', result);
    } catch (error) {
      next(error);
    }
  }

  async updateUserRoleOrStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = await superAdminService.updateUserRoleOrStatus(
        req.params.id as string,
        req.body,
        req.user!._id.toString()
      );
      sendResponse(res, 200, 'User updated successfully.', { user });
    } catch (error) {
      next(error);
    }
  }

  async deleteUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await superAdminService.deleteUser(req.params.id as string, req.user!._id.toString());
      sendResponse(res, 200, 'User deleted successfully.');
    } catch (error) {
      next(error);
    }
  }

  // Audit Logs
  async getAuditLogs(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await superAdminService.getAuditLogs({
        page: req.query.page ? parseInt(req.query.page as string, 10) : undefined,
        limit: req.query.limit ? parseInt(req.query.limit as string, 10) : undefined,
        action: req.query.action as string,
        search: req.query.search as string,
      });
      sendResponse(res, 200, 'Audit logs retrieved.', result);
    } catch (error) {
      next(error);
    }
  }

  // Coupons
  async getCoupons(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await superAdminService.getCoupons({
        page: req.query.page ? parseInt(req.query.page as string, 10) : undefined,
        limit: req.query.limit ? parseInt(req.query.limit as string, 10) : undefined,
        search: req.query.search as string,
        status: req.query.status as string,
        discountType: req.query.discountType as string,
      });
      sendResponse(res, 200, 'Coupons retrieved.', result);
    } catch (error) {
      next(error);
    }
  }

  async createCoupon(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const coupon = await superAdminService.createCoupon(req.body, req.user!._id.toString());
      sendResponse(res, 201, 'Coupon created successfully.', { coupon });
    } catch (error) {
      next(error);
    }
  }

  async updateCoupon(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const coupon = await superAdminService.updateCoupon(
        req.params.id as string,
        req.body,
        req.user!._id.toString()
      );
      sendResponse(res, 200, 'Coupon updated successfully.', { coupon });
    } catch (error) {
      next(error);
    }
  }

  async toggleCouponStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const coupon = await superAdminService.toggleCouponStatus(req.params.id as string);
      sendResponse(res, 200, `Coupon is now ${coupon.isActive ? 'Active' : 'Inactive'}.`, { coupon });
    } catch (error) {
      next(error);
    }
  }

  async deleteCoupon(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await superAdminService.deleteCoupon(req.params.id as string, req.user!._id.toString());
      sendResponse(res, 200, 'Coupon deleted successfully.');
    } catch (error) {
      next(error);
    }
  }

  // Support Tickets
  async getSupportTickets(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await superAdminService.getSupportTickets({
        status: req.query.status as string,
        priority: req.query.priority as string,
        search: req.query.search as string,
        page: req.query.page ? parseInt(req.query.page as string, 10) : undefined,
        limit: req.query.limit ? parseInt(req.query.limit as string, 10) : undefined,
      });
      sendResponse(res, 200, 'Support tickets retrieved.', result);
    } catch (error) {
      next(error);
    }
  }

  async replySupportTicket(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const ticket = await superAdminService.replySupportTicket(
        req.params.id as string,
        req.body.message,
        req.body.status,
        req.user!._id.toString()
      );
      sendResponse(res, 200, 'Response sent to support ticket.', { ticket });
    } catch (error) {
      next(error);
    }
  }

  async deleteSupportTicket(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await superAdminService.deleteSupportTicket(req.params.id as string, req.user!._id.toString());
      sendResponse(res, 200, 'Support ticket deleted successfully.');
    } catch (error) {
      next(error);
    }
  }

  // Platform Settings
  async getPlatformSettings(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const settings = await superAdminService.getPlatformSettings();
      sendResponse(res, 200, 'Platform settings retrieved.', { settings });
    } catch (error) {
      next(error);
    }
  }

  async updatePlatformSettings(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const settings = await superAdminService.updatePlatformSettings(
        req.body,
        req.user!._id.toString()
      );
      sendResponse(res, 200, 'Platform settings updated successfully.', { settings });
    } catch (error) {
      next(error);
    }
  }

  // Categories
  async getCategories(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const categories = await superAdminService.getCategories();
      sendResponse(res, 200, 'Categories retrieved.', { categories });
    } catch (error) {
      next(error);
    }
  }

  async createCategory(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const category = await superAdminService.createCategory(req.body);
      sendResponse(res, 201, 'Category created successfully.', { category });
    } catch (error) {
      next(error);
    }
  }

  // Revenue Reports
  async getRevenueReports(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const days = req.query.days ? parseInt(req.query.days as string, 10) : 30;
      const reports = await superAdminService.getRevenueReports(days);
      sendResponse(res, 200, 'Revenue analytics reports retrieved.', reports);
    } catch (error) {
      next(error);
    }
  }
}

export const superAdminController = new SuperAdminController();
