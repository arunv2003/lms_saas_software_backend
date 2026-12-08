import { Router } from 'express';
import { superAdminController } from './superAdmin.controller.js';
import { authenticate } from '../../middleware/auth.js';
import { authorize } from '../../middleware/rbac.js';
import { validate } from '../../middleware/validate.js';
import { UserRole } from '../../constants/roles.js';
import {
  updateInstituteStatusSchema,
  updateInstituteEntitlementsSchema,
  createPlanSchema,
  updatePlanSchema,
  createCouponSchema,
  replyTicketSchema,
  updatePlatformSettingsSchema,
  createCategorySchema,
} from './superAdmin.validation.js';

const router = Router();

// Strict RBAC: All endpoints require authentication and SUPER_ADMIN role
router.use(authenticate, authorize(UserRole.SUPER_ADMIN));

// Platform Dashboard Stats
router.get('/dashboard-stats', superAdminController.getDashboardStats);

// Institutes Management
router.get('/institutes', superAdminController.getInstitutes);
router.get('/institutes/:id', superAdminController.getInstituteById);
router.put('/institutes/:id', superAdminController.updateInstitute);
router.delete('/institutes/:id', superAdminController.deleteInstitute);
router.patch(
  '/institutes/:id/status',
  validate(updateInstituteStatusSchema),
  superAdminController.updateInstituteStatus
);
router.patch(
  '/institutes/:id/entitlements',
  validate(updateInstituteEntitlementsSchema),
  superAdminController.updateInstituteEntitlements
);

// Subscription Plans
router.get('/plans', superAdminController.getSubscriptionPlans);
router.post('/plans', validate(createPlanSchema), superAdminController.createSubscriptionPlan);
router.put('/plans/:id', validate(updatePlanSchema), superAdminController.updateSubscriptionPlan);
router.delete('/plans/:id', superAdminController.deleteSubscriptionPlan);

// Users Oversight
router.get('/users', superAdminController.getPlatformUsers);
router.patch('/users/:id', superAdminController.updateUserRoleOrStatus);
router.delete('/users/:id', superAdminController.deleteUser);

// Audit Logs
router.get('/audit-logs', superAdminController.getAuditLogs);

// Coupons
router.get('/coupons', superAdminController.getCoupons);
router.post('/coupons', validate(createCouponSchema), superAdminController.createCoupon);
router.put('/coupons/:id', superAdminController.updateCoupon);
router.patch('/coupons/:id/toggle', superAdminController.toggleCouponStatus);
router.delete('/coupons/:id', superAdminController.deleteCoupon);

// Support Tickets
router.get('/tickets', superAdminController.getSupportTickets);
router.post('/tickets/:id/reply', validate(replyTicketSchema), superAdminController.replySupportTicket);
router.delete('/tickets/:id', superAdminController.deleteSupportTicket);

// Platform Settings
router.get('/settings', superAdminController.getPlatformSettings);
router.put('/settings', validate(updatePlatformSettingsSchema), superAdminController.updatePlatformSettings);

// Categories
router.get('/categories', superAdminController.getCategories);
router.post('/categories', validate(createCategorySchema), superAdminController.createCategory);

// Revenue Reports
router.get('/revenue-reports', superAdminController.getRevenueReports);

export const superAdminRoutes = router;
