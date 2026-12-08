import { z } from 'zod';

export const createCourseOrderSchema = z.object({
  body: z.object({
    courseId: z.string().min(1, 'courseId is required'),
    couponCode: z.string().optional(),
  }),
});

export const verifyPaymentSchema = z.object({
  body: z.object({
    razorpay_order_id: z.string().min(1, 'razorpay_order_id is required'),
    razorpay_payment_id: z.string().min(1, 'razorpay_payment_id is required'),
    razorpay_signature: z.string().min(1, 'razorpay_signature is required'),
  }),
});

export const createSubscriptionOrderSchema = z.object({
  body: z.object({
    planId: z.string().min(1, 'planId is required'),
    billingCycle: z.enum(['MONTHLY', 'YEARLY']),
  }),
});

export const validateCouponSchema = z.object({
  body: z.object({
    code: z.string().min(1, 'Coupon code is required'),
    amount: z.number().min(0, 'Purchase amount is required'),
  }),
});
