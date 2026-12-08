import type { Request, Response, NextFunction } from 'express';
import { authService } from './auth.service.js';
import { sendResponse } from '../../utils/apiResponse.js';
import { getRefreshTokenCookieOptions } from '../../utils/jwt.js';
import {
  registerInstituteSchema,
  registerUserSchema,
  loginSchema,
  verifyEmailSchema,
  sendPhoneOtpSchema,
  verifyPhoneOtpSchema,
  resendVerificationSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema,
  updateProfileSchema,
  updateAccountStatusSchema,
  createOnboardingOrderSchema,
} from './auth.validation.js';

export class AuthController {
  /**
   * Get active public subscription plans directly from DB
   */
  async getPublicPlans(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const plans = await authService.getPublicPlans();
      sendResponse(res, 200, 'Subscription plans retrieved successfully.', { plans });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Create Razorpay Order for institute onboarding checkout
   */
  async createOnboardingOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const parsed = await createOnboardingOrderSchema.parseAsync({ body: req.body });
      const order = await authService.createOnboardingOrder(parsed.body);
      sendResponse(res, 201, 'Onboarding payment order created.', order);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Register a new Institute and Admin
   */
  async registerInstitute(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const parsed = await registerInstituteSchema.parseAsync({ body: req.body });
      const result = await authService.registerInstitute(parsed.body);
      sendResponse(res, 201, 'Institute registered successfully.', {
        institute: {
          id: result.institute._id,
          name: result.institute.name,
          subdomain: result.institute.subdomain,
          status: result.institute.status,
          limits: result.institute.limits,
          subscription: result.institute.subscription,
          instituteType: result.institute.instituteType,
          academicClassification:
            result.institute.academicClassification ||
            (result.institute.instituteType === 'COLLEGE' || result.institute.instituteType === 'UNIVERSITY'
              ? 'COLLEGE'
              : 'SCHOOL'),
          courseTracks: result.institute.courseTracks || [],
          affiliatedBoardOrUniversity: result.institute.affiliatedBoardOrUniversity || '',
        },
        adminUser: {
          id: result.user._id,
          email: result.user.email,
          role: result.user.role,
          name: `${result.user.firstName} ${result.user.lastName}`,
        },
        transaction: result.transaction,
        verificationToken: result.verificationToken,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Register Teacher / Student / Parent under current Institute
   */
  async registerUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const parsed = await registerUserSchema.parseAsync({ body: req.body });
      const result = await authService.registerUser(req.user as any, parsed.body);
      sendResponse(res, 201, `${parsed.body.role} account created successfully.`, {
        user: {
          id: result.user._id,
          email: result.user.email,
          role: result.user.role,
          name: `${result.user.firstName} ${result.user.lastName}`,
          status: result.user.status,
        },
        verificationToken: result.verificationToken,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Login with email, password, and optional subdomain
   */
  async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const parsed = await loginSchema.parseAsync({ body: req.body });
      const result = await authService.login(parsed.body);

      // Set Refresh Token in secure HttpOnly cookie
      res.cookie('refreshToken', result.refreshToken, getRefreshTokenCookieOptions());

      sendResponse(res, 200, 'Login successful.', {
        accessToken: result.accessToken,
        user: {
          id: result.user._id,
          email: result.user.email,
          role: result.user.role,
          firstName: result.user.firstName,
          lastName: result.user.lastName,
          avatarUrl: result.user.avatarUrl,
          isEmailVerified: result.user.isEmailVerified,
          status: result.user.status,
        },
        institute: result.institute
          ? {
            id: result.institute._id,
            name: result.institute.name,
            subdomain: result.institute.subdomain,
            brandColor: result.institute.brandColor,
            logoUrl: result.institute.logoUrl,
            instituteType: result.institute.instituteType,
            academicClassification:
              result.institute.academicClassification ||
              (result.institute.instituteType === 'COLLEGE' || result.institute.instituteType === 'UNIVERSITY'
                ? 'COLLEGE'
                : 'SCHOOL'),
            courseTracks: result.institute.courseTracks || [],
            affiliatedBoardOrUniversity: result.institute.affiliatedBoardOrUniversity || '',
            academicStructure: result.institute.academicStructure || null,
          }
          : null,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Refresh Token and receive new Access Token
   */
  async refreshToken(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const token = req.cookies?.refreshToken || req.body?.refreshToken;
      if (!token) {
        res.status(401).json({ success: false, message: 'Refresh token not found.' });
        return;
      }

      const result = await authService.refreshToken(token);

      // Update cookie with new rotated refresh token
      res.cookie('refreshToken', result.newRefreshToken, getRefreshTokenCookieOptions());

      sendResponse(res, 200, 'Token refreshed successfully.', {
        accessToken: result.accessToken,
        user: {
          id: result.user._id,
          email: result.user.email,
          role: result.user.role,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Logout and clear cookies
   */
  async logout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (req.user) {
        await authService.logout(req.user._id.toString());
      }
      res.clearCookie('refreshToken', getRefreshTokenCookieOptions());
      sendResponse(res, 200, 'Logged out successfully.');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Verify Email
   */
  async verifyEmail(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const parsed = await verifyEmailSchema.parseAsync({ body: req.body });
      await authService.verifyEmail(parsed.body.token);
      sendResponse(res, 200, 'Email verified successfully. You may now access all features.');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Send Phone Verification OTP
   */
  async sendPhoneOtp(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const parsed = await sendPhoneOtpSchema.parseAsync({ body: req.body });
      const result = await authService.sendPhoneOtp(req.user!._id.toString(), parsed.body.phone);
      sendResponse(res, 200, 'Verification code dispatched to phone number.', {
        phone: result.phone,
        otpCode: result.otpCode, // Surfaced in response for dev/testing environment
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Verify Phone Verification OTP
   */
  async verifyPhoneOtp(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const parsed = await verifyPhoneOtpSchema.parseAsync({ body: req.body });
      await authService.verifyPhoneOtp(req.user!._id.toString(), parsed.body.code);
      sendResponse(res, 200, 'Phone number verified successfully.');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Resend Verification Email
   */
  async resendVerification(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const parsed = await resendVerificationSchema.parseAsync({ body: req.body });
      const token = await authService.resendVerification(parsed.body.email, parsed.body.subdomain);
      sendResponse(res, 200, 'Verification token generated and dispatched.', { token });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Request Password Reset
   */
  async forgotPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const parsed = await forgotPasswordSchema.parseAsync({ body: req.body });
      const token = await authService.forgotPassword(parsed.body.email, parsed.body.subdomain);
      sendResponse(res, 200, 'Password reset instructions have been dispatched.', { token });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Reset Password
   */
  async resetPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const parsed = await resetPasswordSchema.parseAsync({ body: req.body });
      await authService.resetPassword(parsed.body.token, parsed.body.newPassword);
      sendResponse(res, 200, 'Password has been reset successfully. Please log in with your new password.');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Change Password
   */
  async changePassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const parsed = await changePasswordSchema.parseAsync({ body: req.body });
      await authService.changePassword(
        req.user!._id.toString(),
        parsed.body.currentPassword,
        parsed.body.newPassword
      );
      res.clearCookie('refreshToken', getRefreshTokenCookieOptions());
      sendResponse(res, 200, 'Password changed successfully. Please log in again.');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get Current Authenticated Profile
   */
  async getMe(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      sendResponse(res, 200, 'Profile fetched successfully.', {
        user: req.user,
        tenant: req.tenant || null,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Update Profile
   */
  async updateProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const parsed = await updateProfileSchema.parseAsync({ body: req.body });
      const updatedUser = await authService.updateProfile(req.user!._id.toString(), parsed.body);
      sendResponse(res, 200, 'Profile updated successfully.', { user: updatedUser });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Update User Account Status
   */
  async updateAccountStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const parsed = await updateAccountStatusSchema.parseAsync({ body: req.body });
      const user = await authService.updateAccountStatus(
        req.params.id as string,
        parsed.body.status,
        req.user as any
      );
      sendResponse(res, 200, `User status updated to ${user.status}.`, { user });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Soft Delete User
   */
  async deleteUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await authService.softDeleteUser(req.params.id as string, req.user as any);
      sendResponse(res, 200, 'User account has been soft-deleted.');
    } catch (error) {
      next(error);
    }
  }
}

export const authController = new AuthController();
