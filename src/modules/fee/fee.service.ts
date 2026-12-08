import { Types } from 'mongoose';
import { FeeStructure, FeePayment } from './FeeStructure.model.js';
import { AppError } from '../../utils/apiResponse.js';

export class FeeService {
  async getFeeStructures(instituteId: string) {
    return await FeeStructure.find({ instituteId: new Types.ObjectId(instituteId), isDeleted: false })
      .sort({ dueDate: 1 })
      .populate('batchId', 'name');
  }

  async createFeeStructure(instituteId: string, data: any) {
    return await FeeStructure.create({
      ...data,
      instituteId: new Types.ObjectId(instituteId),
    });
  }

  async getFeePayments(instituteId: string) {
    return await FeePayment.find({ instituteId: new Types.ObjectId(instituteId) })
      .sort({ paymentDate: -1 })
      .populate('studentId', 'firstName lastName email phone')
      .populate('feeStructureId', 'title amount');
  }

  async recordFeePayment(
    instituteId: string,
    data: { studentId: string; feeStructureId: string; amountPaid: number; paymentMethod?: string }
  ) {
    const receiptNum = `REC-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;

    return await FeePayment.create({
      instituteId: new Types.ObjectId(instituteId),
      studentId: new Types.ObjectId(data.studentId),
      feeStructureId: new Types.ObjectId(data.feeStructureId),
      amountPaid: data.amountPaid,
      paymentMethod: data.paymentMethod || 'Cash',
      receiptNumber: receiptNum,
      status: 'PAID',
      paymentDate: new Date(),
    });
  }
}

export const feeService = new FeeService();
