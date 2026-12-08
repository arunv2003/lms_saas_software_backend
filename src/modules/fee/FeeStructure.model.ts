import mongoose, { Document, Schema, Types } from 'mongoose';

export enum FeeType {
  TUITION = 'TUITION',
  ADMISSION = 'ADMISSION',
  EXAM = 'EXAM',
  LAB = 'LAB',
  OTHER = 'OTHER',
}

export interface IFeeStructure extends Document {
  instituteId: Types.ObjectId;
  title: string;
  batchId?: Types.ObjectId;
  amount: number;
  dueDate: Date;
  feeType: FeeType;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const FeeStructureSchema = new Schema<IFeeStructure>(
  {
    instituteId: { type: Schema.Types.ObjectId, ref: 'Institute', required: true, index: true },
    title: { type: String, required: true, trim: true },
    batchId: { type: Schema.Types.ObjectId, ref: 'Batch', index: true },
    amount: { type: Number, required: true, min: 0 },
    dueDate: { type: Date, required: true },
    feeType: {
      type: String,
      enum: Object.values(FeeType),
      default: FeeType.TUITION,
    },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

export const FeeStructure = mongoose.models.FeeStructure || mongoose.model<IFeeStructure>('FeeStructure', FeeStructureSchema);

export interface IFeePayment extends Document {
  instituteId: Types.ObjectId;
  studentId: Types.ObjectId;
  feeStructureId: Types.ObjectId;
  amountPaid: number;
  paymentDate: Date;
  paymentMethod: string;
  receiptNumber: string;
  status: 'PAID' | 'PARTIAL' | 'PENDING';
  createdAt: Date;
  updatedAt: Date;
}

const FeePaymentSchema = new Schema<IFeePayment>(
  {
    instituteId: { type: Schema.Types.ObjectId, ref: 'Institute', required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    feeStructureId: { type: Schema.Types.ObjectId, ref: 'FeeStructure', required: true, index: true },
    amountPaid: { type: Number, required: true, min: 0 },
    paymentDate: { type: Date, default: Date.now },
    paymentMethod: { type: String, default: 'Offline / Cash' },
    receiptNumber: { type: String, required: true, unique: true, index: true },
    status: { type: String, enum: ['PAID', 'PARTIAL', 'PENDING'], default: 'PAID' },
  },
  { timestamps: true }
);

export const FeePayment = mongoose.models.FeePayment || mongoose.model<IFeePayment>('FeePayment', FeePaymentSchema);
