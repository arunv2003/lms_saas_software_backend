import { z } from 'zod';
import { FeeType } from './FeeStructure.model.js';

export const feeStructureSchema = z.object({
  body: z.object({
    title: z.string().min(2).max(100),
    batchId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
    amount: z.number().min(0),
    dueDate: z.string().datetime(),
    feeType: z.enum([FeeType.TUITION, FeeType.ADMISSION, FeeType.EXAM, FeeType.LAB, FeeType.OTHER]),
  }),
});

export const feePaymentSchema = z.object({
  body: z.object({
    studentId: z.string().regex(/^[0-9a-fA-F]{24}$/),
    feeStructureId: z.string().regex(/^[0-9a-fA-F]{24}$/),
    amountPaid: z.number().min(1),
    paymentMethod: z.string().default('Cash'),
  }),
});
