import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ITeacher extends Document {
  instituteId: Types.ObjectId;
  userId: Types.ObjectId;
  teacherId: string; // Readable identifier (e.g., TCH-100234)
  subject?: string;
  salary?: number;
  education?: string;
  qualification?: string;
  degreeUrl?: string;
  degreeFileName?: string;

  // Aadhaar & PAN Documents
  aadhaarNumber?: string;
  aadhaarDocUrl?: string;
  panNumber?: string;
  panDocUrl?: string;

  // Bank Details
  bankName?: string;
  accountNumber?: string;
  ifscCode?: string;
  accountHolderName?: string;

  // Educational Qualifications & Degrees
  education10th?: string;
  education10thDocUrl?: string;
  education12th?: string;
  education12thDocUrl?: string;
  graduation?: string;
  graduationDocUrl?: string;
  postGraduation?: string;
  postGraduationDocUrl?: string;

  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const TeacherSchema = new Schema<ITeacher>(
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
    teacherId: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },
    subject: {
      type: String,
      trim: true,
      default: '',
    },
    salary: {
      type: Number,
      default: 0,
    },
    education: {
      type: String,
      default: '',
    },
    qualification: {
      type: String,
      default: '',
    },
    degreeUrl: {
      type: String,
      default: '',
    },
    degreeFileName: {
      type: String,
      default: '',
    },

    // Aadhaar & PAN Documents
    aadhaarNumber: { type: String, default: '' },
    aadhaarDocUrl: { type: String, default: '' },
    panNumber: { type: String, default: '' },
    panDocUrl: { type: String, default: '' },

    // Bank Details
    bankName: { type: String, default: '' },
    accountNumber: { type: String, default: '' },
    ifscCode: { type: String, default: '' },
    accountHolderName: { type: String, default: '' },

    // Degrees
    education10th: { type: String, default: '' },
    education10thDocUrl: { type: String, default: '' },
    education12th: { type: String, default: '' },
    education12thDocUrl: { type: String, default: '' },
    graduation: { type: String, default: '' },
    graduationDocUrl: { type: String, default: '' },
    postGraduation: { type: String, default: '' },
    postGraduationDocUrl: { type: String, default: '' },

    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  { timestamps: true }
);

TeacherSchema.index({ instituteId: 1, teacherId: 1 }, { sparse: true });

export const Teacher = mongoose.models.Teacher || mongoose.model<ITeacher>('Teacher', TeacherSchema);

