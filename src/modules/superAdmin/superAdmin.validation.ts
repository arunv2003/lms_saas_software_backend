import { z } from 'zod';
import { InstituteStatus } from '../../constants/status.js';
import { TicketStatus, TicketPriority } from '../communication/SupportTicket.model.js';

export const updateInstituteStatusSchema = z.object({
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid institute ID'),
  }),
  body: z.object({
    status: z.enum([
      InstituteStatus.ACTIVE,
      InstituteStatus.PENDING,
      InstituteStatus.SUSPENDED,
      InstituteStatus.INACTIVE,
    ]),
    notes: z.string().optional(),
    extendTrialDays: z.number().int().min(1).max(365).optional(),
  }),
});

export const createPlanSchema = z.object({
  body: z.object({
    name: z.string().min(2).max(100),
    slug: z.string().min(2).max(50).regex(/^[a-z0-9-]+$/),
    description: z.string().optional(),
    priceMonthly: z.number().min(0),
    priceYearly: z.number().min(0),
    features: z.array(z.string()).default([]),
    limits: z.object({
      maxStudents: z.number().int().min(1),
      maxCourses: z.number().int().min(1),
      maxStorageGB: z.number().int().min(1),
    }),
    isPopular: z.boolean().optional(),
  }),
});

export const updatePlanSchema = z.object({
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid plan ID'),
  }),
  body: z.object({
    name: z.string().min(2).max(100).optional(),
    description: z.string().optional(),
    priceMonthly: z.number().min(0).optional(),
    priceYearly: z.number().min(0).optional(),
    features: z.array(z.string()).optional(),
    limits: z
      .object({
        maxStudents: z.number().int().min(1).optional(),
        maxCourses: z.number().int().min(1).optional(),
        maxStorageGB: z.number().int().min(1).optional(),
      })
      .optional(),
    isActive: z.boolean().optional(),
    isPopular: z.boolean().optional(),
  }),
});

export const createCouponSchema = z.object({
  body: z.object({
    code: z.string().min(3).max(25).regex(/^[A-Z0-9_-]+$/),
    discountType: z.enum(['PERCENTAGE', 'FLAT']),
    discountValue: z.number().min(1),
    maxDiscountAmount: z.number().min(0).optional(),
    minPurchaseAmount: z.number().min(0).optional(),
    validUntil: z.string().datetime(),
    usageLimit: z.number().int().min(1).default(100),
  }),
});

export const replyTicketSchema = z.object({
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ticket ID'),
  }),
  body: z.object({
    message: z.string().min(1).max(2000),
    status: z.enum([TicketStatus.OPEN, TicketStatus.IN_PROGRESS, TicketStatus.RESOLVED, TicketStatus.CLOSED]).optional(),
  }),
});

export const updatePlatformSettingsSchema = z.object({
  body: z.object({
    platformName: z.string().optional(),
    supportEmail: z.string().email().optional(),
    supportPhone: z.string().optional(),
    currency: z.string().optional(),
    maintenanceMode: z.boolean().optional(),
    defaultTrialDays: z.number().int().min(0).optional(),
    razorpayEnabled: z.boolean().optional(),
    maxFileUploadSizeMB: z.number().int().min(1).optional(),
  }),
});

export const createCategorySchema = z.object({
  body: z.object({
    name: z.string().min(2).max(100),
    slug: z.string().min(2).max(60).regex(/^[a-z0-9-]+$/),
    description: z.string().optional(),
    icon: z.string().optional(),
  }),
});

export const updateInstituteEntitlementsSchema = z.object({
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid institute ID'),
  }),
  body: z.object({
    subscription: z
      .object({
        plan: z.string().optional(),
        planSlug: z.string().optional(),
        billingCycle: z.enum(['MONTHLY', 'YEARLY']).optional(),
        status: z.enum(['ACTIVE', 'TRIAL', 'EXPIRED', 'GRACE_PERIOD']).optional(),
        currentPeriodEnd: z.string().or(z.date()).optional(),
      })
      .optional(),
    limits: z
      .object({
        maxStudents: z.number().int().min(1).optional(),
        maxCourses: z.number().int().min(1).optional(),
        maxStorageGB: z.number().int().min(1).optional(),
      })
      .optional(),
    settings: z
      .object({
        enableLiveClass: z.boolean().optional(),
        enableParentPortal: z.boolean().optional(),
      })
      .optional(),
    compliance: z
      .object({
        registrationNumber: z.string().optional(),
        taxGstNumber: z.string().optional(),
        verificationStatus: z.enum(['VERIFIED', 'PENDING_REVIEW', 'REJECTED']).optional(),
        notes: z.string().optional(),
        documents: z
          .array(
            z.object({
              documentType: z.string(),
              documentNumber: z.string().optional(),
              documentUrl: z.string(),
              verificationStatus: z.enum(['VERIFIED', 'PENDING', 'REJECTED']).optional(),
              uploadedAt: z.string().or(z.date()).optional(),
            })
          )
          .optional(),
      })
      .optional(),
  }),
});
