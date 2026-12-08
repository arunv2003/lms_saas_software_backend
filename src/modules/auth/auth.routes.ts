import { Router } from 'express';
import { authController } from './auth.controller.js';
import { authenticate } from '../../middleware/auth.js';
import { authorize } from '../../middleware/rbac.js';
import { requireTenant } from '../../middleware/tenant.js';
import {
  authRateLimiter,
  passwordResetLimiter,
} from '../../middleware/rateLimiter.js';
import { UserRole } from '../../constants/roles.js';

const router = Router();

// Public Institute Onboarding & Plans
router.get('/plans', authController.getPublicPlans);

router.post(
  '/onboarding-order',
  authRateLimiter,
  authController.createOnboardingOrder
);

router.post(
  '/register-institute',
  authRateLimiter,
  authController.registerInstitute
);

// Admin-managed Member Registration (Teacher, Student, Parent)
router.post(
  '/register-user',
  authenticate,
  authorize(UserRole.SUPER_ADMIN, UserRole.INSTITUTE_ADMIN),
  requireTenant,
  authController.registerUser
);

// Authentication & Token Management
router.post('/login', authRateLimiter, authController.login);
router.post('/refresh-token', authController.refreshToken);
router.post('/logout', authenticate, authController.logout);

// Verification Workflows
router.post('/verify-email', authController.verifyEmail);
router.post(
  '/resend-verification',
  authRateLimiter,
  authController.resendVerification
);
router.post(
  '/send-phone-otp',
  authenticate,
  authRateLimiter,
  authController.sendPhoneOtp
);
router.post(
  '/verify-phone-otp',
  authenticate,
  authRateLimiter,
  authController.verifyPhoneOtp
);

// Password Reset Workflows
router.post(
  '/forgot-password',
  passwordResetLimiter,
  authController.forgotPassword
);
router.post(
  '/reset-password',
  passwordResetLimiter,
  authController.resetPassword
);

// Authenticated Profile & Security Settings
router.get('/me', authenticate, authController.getMe);
router.put('/me/profile', authenticate, authController.updateProfile);
router.put(
  '/me/change-password',
  authenticate,
  authController.changePassword
);

// User Lifecycle & Status Management (Activate / Suspend / Soft Delete)
router.patch(
  '/users/:id/status',
  authenticate,
  authorize(UserRole.SUPER_ADMIN, UserRole.INSTITUTE_ADMIN),
  requireTenant,
  authController.updateAccountStatus
);
router.delete(
  '/users/:id',
  authenticate,
  authorize(UserRole.SUPER_ADMIN, UserRole.INSTITUTE_ADMIN),
  requireTenant,
  authController.deleteUser
);

export const authRoutes = router;
