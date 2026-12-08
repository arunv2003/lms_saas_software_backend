import { Types } from 'mongoose';
import {
  razorpay,
  createRazorpayOrder,
  verifyRazorpaySignature,
  verifyRazorpayWebhookSignature,
  isMockPaymentGateway,
} from './razorpay.client.js';
import { ENV } from '../../config/env.js';
import {
  PaymentTransaction,
  PaymentStatus,
  PaymentType,
  IPaymentTransaction,
} from './PaymentTransaction.model.js';
import { Course } from '../course/Course.model.js';
import { Enrollment, EnrollmentStatus } from '../enrollment/Enrollment.model.js';
import { Institute } from '../institute/Institute.model.js';
import { SubscriptionPlan } from './SubscriptionPlan.model.js';
import { Coupon } from './Coupon.model.js';
import { User } from '../auth/User.model.js';
import { UserRole } from '../../constants/roles.js';
import { AppError } from '../../utils/apiResponse.js';

export class PaymentService {
  /**
   * Helper: Generate unique human-readable invoice reference
   */
  private generateInvoiceNumber(): string {
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const randomHex = Math.random().toString(36).substring(2, 7).toUpperCase();
    return `INV-${dateStr}-${randomHex}`;
  }

  /**
   * 1. COUPON VALIDATION & DISCOUNT CALCULATION
   */
  async validateCoupon(code: string, purchaseAmount: number) {
    const coupon = await Coupon.findOne({
      code: code.trim().toUpperCase(),
      isActive: true,
      validFrom: { $lte: new Date() },
      validUntil: { $gte: new Date() },
    });

    if (!coupon) {
      throw new AppError('Invalid or expired coupon code.', 400);
    }

    if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) {
      throw new AppError('Coupon usage limit has been reached.', 400);
    }

    if (coupon.minPurchaseAmount && purchaseAmount < coupon.minPurchaseAmount) {
      throw new AppError(
        `Minimum purchase amount of ₹${coupon.minPurchaseAmount} required for this coupon.`,
        400
      );
    }

    let discount = 0;
    if (coupon.discountType === 'PERCENTAGE') {
      discount = (purchaseAmount * coupon.discountValue) / 100;
      if (coupon.maxDiscountAmount && discount > coupon.maxDiscountAmount) {
        discount = coupon.maxDiscountAmount;
      }
    } else {
      discount = coupon.discountValue;
    }

    discount = Math.min(discount, purchaseAmount);
    const finalAmount = Math.max(0, purchaseAmount - discount);

    return {
      couponCode: coupon.code,
      discountAmount: discount,
      finalAmount,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
    };
  }

  /**
   * 2. STUDENT COURSE PURCHASE: Create Razorpay Order
   */
  async createCourseOrder(studentId: string, courseId: string, couponCode?: string) {
    const sId = new Types.ObjectId(studentId);
    const cId = new Types.ObjectId(courseId);

    const course = await Course.findOne({ _id: cId, isDeleted: false });
    if (!course) throw new AppError('Course not found.', 404);

    // Check if already actively enrolled
    const existingEnrollment = await Enrollment.findOne({
      studentId: sId,
      courseId: cId,
      status: EnrollmentStatus.ACTIVE,
    });
    if (existingEnrollment) {
      throw new AppError('You are already actively enrolled in this course.', 400);
    }

    const originalPrice = course.pricing?.isFree ? 0 : course.pricing?.price || 0;

    // Apply coupon discount if given
    let discountAmount = 0;
    let finalAmount = originalPrice;
    let appliedCode = '';

    if (couponCode && originalPrice > 0) {
      const discountResult = await this.validateCoupon(couponCode, originalPrice);
      discountAmount = discountResult.discountAmount;
      finalAmount = discountResult.finalAmount;
      appliedCode = discountResult.couponCode;
    }

    const invoiceNumber = this.generateInvoiceNumber();

    // If free course or 100% discount, bypass Razorpay and enroll directly
    if (finalAmount <= 0) {
      const transactionId = `FREE-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
      const txn = await PaymentTransaction.create({
        instituteId: course.instituteId,
        userId: sId,
        type: PaymentType.COURSE_PURCHASE,
        amount: 0,
        currency: 'INR',
        discountAmount: originalPrice,
        couponCode: appliedCode,
        courseId: cId,
        status: PaymentStatus.SUCCESS,
        paymentMethod: 'Free / Coupon',
        razorpayOrderId: `order_free_${Date.now()}`,
        transactionId,
        invoiceNumber,
        notes: 'Enrolled in 100% discounted or free course.',
      });

      // Enroll student
      await Enrollment.findOneAndUpdate(
        { studentId: sId, courseId: cId, instituteId: course.instituteId },
        {
          $set: {
            status: EnrollmentStatus.ACTIVE,
            enrolledAt: new Date(),
            progressPercentage: 0,
          },
        },
        { upsert: true, new: true }
      );

      return {
        isFree: true,
        transactionId: txn.transactionId,
        invoiceNumber: txn.invoiceNumber,
        message: 'Successfully enrolled in course.',
      };
    }

    // Amount in Paise for Razorpay (1 INR = 100 Paise)
    const amountInPaise = Math.round(finalAmount * 100);

    const rzpOrder = await createRazorpayOrder({
      amount: amountInPaise,
      currency: 'INR',
      receipt: invoiceNumber,
      notes: {
        studentId: studentId.toString(),
        courseId: courseId.toString(),
        instituteId: course.instituteId.toString(),
        type: 'COURSE_PURCHASE',
      },
    });

    const txn = await PaymentTransaction.create({
      instituteId: course.instituteId,
      userId: sId,
      type: PaymentType.COURSE_PURCHASE,
      amount: finalAmount,
      currency: 'INR',
      discountAmount,
      couponCode: appliedCode,
      courseId: cId,
      status: PaymentStatus.PENDING,
      paymentMethod: 'Razorpay',
      razorpayOrderId: rzpOrder.id,
      transactionId: rzpOrder.id,
      invoiceNumber,
      notes: `Course purchase order for "${course.title}"`,
      metadata: { originalPrice, discountAmount, razorpayOrderId: rzpOrder.id },
    });

    return {
      isFree: false,
      orderId: rzpOrder.id,
      amount: finalAmount,
      currency: 'INR',
      amountInPaise,
      invoiceNumber: txn.invoiceNumber,
      courseTitle: course.title,
      keyId: ENV.RAZORPAY_KEY_ID,
      isMock: isMockPaymentGateway(),
    };
  }

  /**
   * 2. STUDENT COURSE PURCHASE: Verify Razorpay Payment Signature (Idempotent)
   */
  async verifyCoursePayment(
    studentId: string,
    data: {
      razorpay_order_id: string;
      razorpay_payment_id: string;
      razorpay_signature: string;
    }
  ) {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = data;

    // 1. Check existing transaction
    const txn = await PaymentTransaction.findOne({ razorpayOrderId: razorpay_order_id });
    if (!txn) {
      throw new AppError('Payment order not found on server.', 404);
    }

    // Idempotency: If already marked SUCCESS, return existing receipt
    if (txn.status === PaymentStatus.SUCCESS) {
      return {
        status: PaymentStatus.SUCCESS,
        invoiceNumber: txn.invoiceNumber,
        transactionId: txn.transactionId,
        amount: txn.amount,
        message: 'Payment already verified and enrolled.',
      };
    }

    // 2. Cryptographic signature verification
    const isValid = verifyRazorpaySignature(razorpay_order_id, razorpay_payment_id, razorpay_signature);
    if (!isValid) {
      txn.status = PaymentStatus.FAILED;
      txn.failureReason = 'Cryptographic signature mismatch.';
      await txn.save();
      throw new AppError('Payment verification failed. Invalid signature.', 400);
    }

    // 3. Update transaction to SUCCESS
    txn.status = PaymentStatus.SUCCESS;
    txn.razorpayPaymentId = razorpay_payment_id;
    txn.razorpaySignature = razorpay_signature;
    await txn.save();

    // Increment coupon count if used
    if (txn.couponCode) {
      await Coupon.findOneAndUpdate({ code: txn.couponCode }, { $inc: { usedCount: 1 } });
    }

    // 4. Enroll student atomically into course
    await Enrollment.findOneAndUpdate(
      { studentId: txn.userId, courseId: txn.courseId, instituteId: txn.instituteId },
      {
        $set: {
          status: EnrollmentStatus.ACTIVE,
          enrolledAt: new Date(),
          progressPercentage: 0,
        },
      },
      { upsert: true, new: true }
    );

    return {
      status: PaymentStatus.SUCCESS,
      invoiceNumber: txn.invoiceNumber,
      transactionId: txn.transactionId,
      amount: txn.amount,
      currency: txn.currency,
      message: 'Payment verified successfully! You are now enrolled.',
    };
  }

  /**
   * 3. INSTITUTE SAAS SUBSCRIPTION: Create Subscription Order
   */
  async createSubscriptionOrder(
    instituteId: string,
    planId: string,
    billingCycle: 'MONTHLY' | 'YEARLY',
    userId: string
  ) {
    const instId = new Types.ObjectId(instituteId);
    const pId = new Types.ObjectId(planId);

    const [institute, plan] = await Promise.all([
      Institute.findById(instId),
      SubscriptionPlan.findById(pId),
    ]);

    if (!institute) throw new AppError('Institute not found.', 404);
    if (!plan || !plan.isActive) throw new AppError('Subscription plan not found or inactive.', 404);

    const price = billingCycle === 'YEARLY' ? plan.priceYearly : plan.priceMonthly;
    const invoiceNumber = this.generateInvoiceNumber();

    const amountInPaise = Math.round(price * 100);

    const rzpOrder = await createRazorpayOrder({
      amount: amountInPaise,
      currency: 'INR',
      receipt: invoiceNumber,
      notes: {
        instituteId: instituteId.toString(),
        planId: planId.toString(),
        billingCycle,
        type: 'INSTITUTE_SUBSCRIPTION',
      },
    });

    const txn = await PaymentTransaction.create({
      instituteId: instId,
      userId: new Types.ObjectId(userId),
      type: PaymentType.INSTITUTE_SUBSCRIPTION,
      amount: price,
      currency: 'INR',
      planId: pId,
      billingCycle,
      status: PaymentStatus.PENDING,
      paymentMethod: 'Razorpay',
      razorpayOrderId: rzpOrder.id,
      transactionId: rzpOrder.id,
      invoiceNumber,
      notes: `Institute SaaS subscription: ${plan.name} (${billingCycle})`,
    });

    return {
      orderId: rzpOrder.id,
      amount: price,
      currency: 'INR',
      amountInPaise,
      planName: plan.name,
      billingCycle,
      invoiceNumber: txn.invoiceNumber,
      keyId: ENV.RAZORPAY_KEY_ID,
      isMock: isMockPaymentGateway(),
    };
  }

  /**
   * 3. INSTITUTE SAAS SUBSCRIPTION: Verify Payment & Upgrade Limits
   */
  async verifySubscriptionPayment(
    instituteId: string,
    data: {
      razorpay_order_id: string;
      razorpay_payment_id: string;
      razorpay_signature: string;
    }
  ) {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = data;

    const txn = await PaymentTransaction.findOne({ razorpayOrderId: razorpay_order_id });
    if (!txn) throw new AppError('Subscription order not found.', 404);

    if (txn.status === PaymentStatus.SUCCESS) {
      return {
        status: PaymentStatus.SUCCESS,
        invoiceNumber: txn.invoiceNumber,
        message: 'Subscription already active.',
      };
    }

    const isValid = verifyRazorpaySignature(razorpay_order_id, razorpay_payment_id, razorpay_signature);
    if (!isValid) {
      txn.status = PaymentStatus.FAILED;
      txn.failureReason = 'Signature mismatch on subscription verification.';
      await txn.save();
      throw new AppError('Subscription verification failed. Invalid signature.', 400);
    }

    txn.status = PaymentStatus.SUCCESS;
    txn.razorpayPaymentId = razorpay_payment_id;
    txn.razorpaySignature = razorpay_signature;
    await txn.save();

    // Fetch plan limits
    const plan = await SubscriptionPlan.findById(txn.planId);
    const institute = await Institute.findById(txn.instituteId);

    if (institute && plan) {
      const periodDays = txn.billingCycle === 'YEARLY' ? 365 : 30;
      const currentStart = new Date();
      const currentEnd = new Date(currentStart.getTime() + periodDays * 86400000);

      institute.subscription = {
        status: 'ACTIVE',
        currentPeriodStart: currentStart,
        currentPeriodEnd: currentEnd,
        autoRenew: true,
      };

      // Upgrade tenant limits from plan
      if (plan.limits) {
        institute.limits = {
          maxStudents: plan.limits.maxStudents || 100,
          maxCourses: plan.limits.maxCourses || 20,
          maxStorageGB: plan.limits.maxStorageGB || 10,
        };
      }

      await institute.save();
    }

    return {
      status: PaymentStatus.SUCCESS,
      invoiceNumber: txn.invoiceNumber,
      planName: plan?.name,
      subscriptionEnd: institute?.subscription?.currentPeriodEnd,
      message: 'Institute subscription activated and resource limits updated!',
    };
  }

  /**
   * 4. SUBSCRIPTION EXPIRY & LIMIT ENFORCEMENT
   */
  async checkInstituteLimits(
    instituteId: string,
    resource: 'STUDENTS' | 'COURSES' | 'LIVE_CLASSES'
  ) {
    const instId = new Types.ObjectId(instituteId);
    const institute = await Institute.findById(instId);
    if (!institute) throw new AppError('Institute not found.', 404);

    // Check trial or subscription expiry
    const now = new Date();
    const isExpired =
      institute.subscription?.status === 'EXPIRED' ||
      (institute.subscription?.currentPeriodEnd && now > new Date(institute.subscription.currentPeriodEnd));

    if (isExpired) {
      if (institute.subscription && institute.subscription.status !== 'EXPIRED') {
        institute.subscription.status = 'EXPIRED';
        await institute.save();
      }
      throw new AppError(
        'Institute subscription has expired. Please upgrade or renew your plan to continue.',
        403
      );
    }

    if (resource === 'STUDENTS') {
      const activeStudents = await User.countDocuments({
        instituteId: instId,
        role: UserRole.STUDENT,
        status: 'ACTIVE',
      } as any);
      if (activeStudents >= institute.limits.maxStudents) {
        throw new AppError(
          `Student limit exceeded (${activeStudents}/${institute.limits.maxStudents}). Please upgrade your plan.`,
          403
        );
      }
    } else if (resource === 'COURSES') {
      const activeCourses = await Course.countDocuments({
        instituteId: instId,
        isDeleted: false,
      });
      if (activeCourses >= institute.limits.maxCourses) {
        throw new AppError(
          `Course limit exceeded (${activeCourses}/${institute.limits.maxCourses}). Please upgrade your plan.`,
          403
        );
      }
    } else if (resource === 'LIVE_CLASSES') {
      if (!institute.settings?.enableLiveClass) {
        throw new AppError(
          'Live classes module is disabled or not included in your institute subscription package. Please upgrade to a plan that includes interactive live classes.',
          403
        );
      }
    }
  }

  /**
   * 5. RAZORPAY WEBHOOK HANDLER: Idempotent & Cryptographically Signed
   */
  async handleWebhook(rawBody: string | Buffer, signature: string, eventData: any) {
    const isValid = verifyRazorpayWebhookSignature(rawBody, signature);
    if (!isValid) {
      throw new AppError('Invalid Razorpay webhook signature.', 400);
    }

    const event = eventData.event;
    const payment = eventData.payload?.payment?.entity;
    const orderId = payment?.order_id;

    if (!orderId) {
      return { received: true, message: 'No order ID present in webhook event.' };
    }

    const txn = await PaymentTransaction.findOne({ razorpayOrderId: orderId });
    if (!txn) {
      return { received: true, message: 'Transaction not found for webhook order.' };
    }

    if (event === 'payment.captured') {
      if (txn.status !== PaymentStatus.SUCCESS) {
        txn.status = PaymentStatus.SUCCESS;
        txn.razorpayPaymentId = payment.id;
        await txn.save();

        if (txn.type === PaymentType.COURSE_PURCHASE && txn.courseId) {
          await Enrollment.findOneAndUpdate(
            { studentId: txn.userId, courseId: txn.courseId, instituteId: txn.instituteId },
            {
              $set: {
                status: EnrollmentStatus.ACTIVE,
                enrolledAt: new Date(),
                progressPercentage: 0,
              },
            },
            { upsert: true }
          );
        }
      }
    } else if (event === 'payment.failed') {
      txn.status = PaymentStatus.FAILED;
      txn.failureReason = payment.error_description || 'Payment failed on gateway.';
      await txn.save();
    } else if (event === 'refund.processed') {
      txn.status = PaymentStatus.REFUNDED;
      txn.refundId = eventData.payload?.refund?.entity?.id;
      txn.refundAmount = (eventData.payload?.refund?.entity?.amount || 0) / 100;
      txn.refundedAt = new Date();
      await txn.save();
    }

    return { received: true, event };
  }

  /**
   * 6. PAYMENT HISTORY & INVOICE DETAILS
   */
  async getStudentPaymentHistory(studentId: string) {
    return await PaymentTransaction.find({
      userId: new Types.ObjectId(studentId),
      type: PaymentType.COURSE_PURCHASE,
    })
      .sort({ createdAt: -1 })
      .populate('courseId', 'title thumbnail pricing');
  }

  async getInstitutePaymentHistory(instituteId: string) {
    return await PaymentTransaction.find({
      instituteId: new Types.ObjectId(instituteId),
      type: PaymentType.INSTITUTE_SUBSCRIPTION,
    })
      .sort({ createdAt: -1 })
      .populate('planId', 'name priceMonthly priceYearly');
  }

  async getInvoiceDetails(invoiceNumber: string) {
    const txn = await PaymentTransaction.findOne({ invoiceNumber })
      .populate('userId', 'firstName lastName email phone')
      .populate('instituteId', 'name contact logoUrl subdomain')
      .populate('courseId', 'title')
      .populate('planId', 'name');

    if (!txn) throw new AppError('Invoice not found.', 404);
    return txn;
  }

  /**
   * 7. REVENUE REPORTS
   */
  async getRevenueReports(instituteId?: string) {
    const query: any = { status: PaymentStatus.SUCCESS };
    if (instituteId) {
      query.instituteId = new Types.ObjectId(instituteId);
    }

    const transactions = await PaymentTransaction.find(query).sort({ createdAt: 1 });

    const totalRevenue = transactions.reduce((acc, t) => acc + (t.amount || 0), 0);
    const courseSalesCount = transactions.filter((t) => t.type === PaymentType.COURSE_PURCHASE).length;
    const subscriptionCount = transactions.filter((t) => t.type === PaymentType.INSTITUTE_SUBSCRIPTION).length;

    // Monthly breakdown
    const monthlyMap: Record<string, number> = {};
    transactions.forEach((t) => {
      const monthKey = t.createdAt.toISOString().slice(0, 7); // YYYY-MM
      monthlyMap[monthKey] = (monthlyMap[monthKey] || 0) + t.amount;
    });

    const monthlyBreakdown = Object.entries(monthlyMap).map(([month, total]) => ({
      month,
      total,
    }));

    return {
      totalRevenue,
      courseSalesCount,
      subscriptionCount,
      transactionCount: transactions.length,
      monthlyBreakdown,
    };
  }
}

export const paymentService = new PaymentService();
