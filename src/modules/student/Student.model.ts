import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IStudent extends Document {
  instituteId: Types.ObjectId;
  userId: Types.ObjectId;
  studentId: string; // Readable identifier (e.g., STU-100234)
  rollNumber?: string;
  admissionClass?: string;
  degreeProgram?: string;
  academicStream?: string;
  academicYear?: string;

  // Marks & Certificates
  education10thMarks?: string;
  education10thDocUrl?: string;
  education12thMarks?: string;
  education12thDocUrl?: string;
  noDuesDocUrl?: string;
  transferCertificateDocUrl?: string;

  // Aadhaar & PAN Documents
  aadhaarNumber?: string;
  aadhaarDocUrl?: string;
  panNumber?: string;
  panDocUrl?: string;

  // Parent / Guardian Info
  parentName?: string;
  parentRelation?: string;
  parentPhone?: string;
  parentEmail?: string;
  parentAadhaarNumber?: string;
  parentAadhaarDocUrl?: string;
  parentPanNumber?: string;
  parentPanDocUrl?: string;

  // Bank Info
  bankName?: string;
  accountHolderName?: string;
  accountNumber?: string;
  ifscCode?: string;

  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const StudentSchema = new Schema<IStudent>(
  {
    instituteId: {
      type: Schema.Types.ObjectId,
      ref: 'Institute',
      required: true,
      index: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    studentId: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },
    rollNumber: {
      type: String,
      trim: true,
      default: '',
    },
    admissionClass: {
      type: String,
      default: '',
    },
    degreeProgram: {
      type: String,
      default: '',
    },
    academicStream: {
      type: String,
      default: '',
    },
    academicYear: {
      type: String,
      default: '',
    },

    // Marks & Certificates
    education10thMarks: { type: String, default: '' },
    education10thDocUrl: { type: String, default: '' },
    education12thMarks: { type: String, default: '' },
    education12thDocUrl: { type: String, default: '' },
    noDuesDocUrl: { type: String, default: '' },
    transferCertificateDocUrl: { type: String, default: '' },

    // Aadhaar & PAN Documents
    aadhaarNumber: { type: String, default: '' },
    aadhaarDocUrl: { type: String, default: '' },
    panNumber: { type: String, default: '' },
    panDocUrl: { type: String, default: '' },

    // Parent / Guardian Details
    parentName: { type: String, default: '' },
    parentRelation: { type: String, default: 'Father' },
    parentPhone: { type: String, default: '' },
    parentEmail: { type: String, default: '' },
    parentAadhaarNumber: { type: String, default: '' },
    parentAadhaarDocUrl: { type: String, default: '' },
    parentPanNumber: { type: String, default: '' },
    parentPanDocUrl: { type: String, default: '' },

    // Bank Details
    bankName: { type: String, default: '' },
    accountHolderName: { type: String, default: '' },
    accountNumber: { type: String, default: '' },
    ifscCode: { type: String, default: '' },

    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  { timestamps: true }
);

StudentSchema.index({ instituteId: 1, studentId: 1 }, { sparse: true });

export const Student = mongoose.models.Student || mongoose.model<IStudent>('Student', StudentSchema);

