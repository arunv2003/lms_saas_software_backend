import { Router } from 'express';
import { paymentController } from './payment.controller.js';
import { authenticate } from '../../middleware/auth.js';
import { authorize } from '../../middleware/rbac.js';
import { requireTenant } from '../../middleware/tenant.js';
import { validate } from '../../middleware/validate.js';
import { UserRole } from '../../constants/roles.js';
import {
  createCourseOrderSchema,
  verifyPaymentSchema,
  createSubscriptionOrderSchema,
  validateCouponSchema,
} from './payment.validation.js';

export const paymentRoutes = Router();

// --- PUBLIC RAZORPAY WEBHOOK (Signature Verified on server) ---
paymentRoutes.post('/webhook', paymentController.handleWebhook);

// Protected routes below
paymentRoutes.use(authenticate);

// --- COUPON VALIDATION ---
paymentRoutes.post(
  '/coupons/validate',
  validate(validateCouponSchema),
  paymentController.validateCoupon
);

// --- STUDENT COURSE PURCHASES ---
paymentRoutes.post(
  '/courses/order',
  authorize(UserRole.STUDENT, UserRole.INSTITUTE_ADMIN, UserRole.SUPER_ADMIN),
  validate(createCourseOrderSchema),
  paymentController.createCourseOrder
);

paymentRoutes.post(
  '/courses/verify',
  authorize(UserRole.STUDENT, UserRole.INSTITUTE_ADMIN, UserRole.SUPER_ADMIN),
  validate(verifyPaymentSchema),
  paymentController.verifyCoursePayment
);

paymentRoutes.get(
  '/student/history',
  authorize(UserRole.STUDENT, UserRole.INSTITUTE_ADMIN, UserRole.SUPER_ADMIN),
  paymentController.getStudentPaymentHistory
);

// --- INSTITUTE SAAS SUBSCRIPTION ---
paymentRoutes.post(
  '/subscription/order',
  requireTenant,
  authorize(UserRole.INSTITUTE_ADMIN, UserRole.SUPER_ADMIN),
  validate(createSubscriptionOrderSchema),
  paymentController.createSubscriptionOrder
);

paymentRoutes.post(
  '/subscription/verify',
  requireTenant,
  authorize(UserRole.INSTITUTE_ADMIN, UserRole.SUPER_ADMIN),
  validate(verifyPaymentSchema),
  paymentController.verifySubscriptionPayment
);

paymentRoutes.get(
  '/institute/history',
  requireTenant,
  authorize(UserRole.INSTITUTE_ADMIN, UserRole.SUPER_ADMIN),
  paymentController.getInstitutePaymentHistory
);

// --- INVOICES & REVENUE ANALYTICS ---
paymentRoutes.get(
  '/invoices/:invoiceNumber',
  paymentController.getInvoice
);

paymentRoutes.get(
  '/revenue/reports',
  requireTenant,
  authorize(UserRole.INSTITUTE_ADMIN, UserRole.SUPER_ADMIN),
  paymentController.getRevenueReports
);
