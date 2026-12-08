import mongoose, { Document, Schema, Types } from 'mongoose';

export enum PaymentStatus {
  SUCCESS = 'SUCCESS',
  PENDING = 'PENDING',
  FAILED = 'FAILED',
  REFUNDED = 'REFUNDED',
}

export enum PaymentType {
  INSTITUTE_SUBSCRIPTION = 'INSTITUTE_SUBSCRIPTION',
  COURSE_PURCHASE = 'COURSE_PURCHASE',
}

export interface IPaymentTransaction extends Document {
  instituteId?: Types.ObjectId;
  userId: Types.ObjectId;
  type: PaymentType;
  amount: number;
  currency: string;
  discountAmount: number;
  couponCode?: string;
  courseId?: Types.ObjectId;
  planId?: Types.ObjectId;
  billingCycle?: 'MONTHLY' | 'YEARLY';
  status: PaymentStatus;
  paymentMethod: string;
  razorpayOrderId: string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
  transactionId: string;
  invoiceNumber: string;
  refundId?: string;
  refundAmount?: number;
  refundReason?: string;
  refundedAt?: Date;
  failureReason?: string;
  notes?: string;
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

const PaymentTransactionSchema = new Schema<IPaymentTransaction>(
  {
    instituteId: { type: Schema.Types.ObjectId, ref: 'Institute', index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: {
      type: String,
      enum: Object.values(PaymentType),
      required: true,
      index: true,
    },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR' },
    discountAmount: { type: Number, default: 0, min: 0 },
    couponCode: { type: String, uppercase: true, trim: true },
    courseId: { type: Schema.Types.ObjectId, ref: 'Course', index: true },
    planId: { type: Schema.Types.ObjectId, ref: 'SubscriptionPlan', index: true },
    billingCycle: { type: String, enum: ['MONTHLY', 'YEARLY'] },
    status: {
      type: String,
      enum: Object.values(PaymentStatus),
      default: PaymentStatus.PENDING,
      index: true,
    },
    paymentMethod: { type: String, default: 'Razorpay' },
    razorpayOrderId: { type: String, required: true, unique: true, index: true },
    razorpayPaymentId: { type: String, sparse: true, index: true },
    razorpaySignature: { type: String },
    transactionId: { type: String, required: true, unique: true, index: true },
    invoiceNumber: { type: String, required: true, unique: true, index: true },
    refundId: { type: String },
    refundAmount: { type: Number, default: 0 },
    refundReason: { type: String },
    refundedAt: { type: Date },
    failureReason: { type: String },
    notes: { type: String, default: '' },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: true }
);

export const PaymentTransaction = mongoose.model<IPaymentTransaction>(
  'PaymentTransaction',
  PaymentTransactionSchema
);
