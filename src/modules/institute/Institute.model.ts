import mongoose, { Document, Schema } from 'mongoose';
import { InstituteStatus } from '../../constants/status.js';

export interface IInstitute extends Document {
  name: string;
  subdomain: string;
  customDomain?: string;
  logoUrl?: string;
  brandColor?: string;
  bannerUrl?: string;
  contact: {
    email: string;
    phone?: string;
    address?: string;
    city?: string;
    country?: string;
  };
  instituteType?: string;
  academicClassification?: 'SCHOOL' | 'COLLEGE' | 'COACHING' | 'OTHER';
  courseTracks?: string[];
  affiliatedBoardOrUniversity?: string;
  academicStructure?: {
    primarySystem?: 'CLASS_BASED' | 'SEMESTER_BASED';
    gradingSystem?: 'MARKS_PERCENTAGE' | 'CGPA_SGPA' | 'CCE_GRADES';
    activeLevelsOrDegrees?: string[];
  };
  compliance?: {
    registrationNumber?: string;
    taxGstNumber?: string;
    documentType?: string;
    documentUrl?: string;
    documents?: Array<{
      documentType: string;
      documentNumber?: string;
      documentUrl: string;
      verificationStatus?: 'VERIFIED' | 'PENDING' | 'REJECTED';
      uploadedAt?: Date;
    }>;
    verificationStatus?: 'VERIFIED' | 'PENDING_REVIEW' | 'REJECTED';
    verifiedAt?: Date;
    notes?: string;
  };
  status: InstituteStatus;
  subscription: {
    plan?: string;
    planSlug?: string;
    billingCycle?: 'MONTHLY' | 'YEARLY';
    status: 'ACTIVE' | 'TRIAL' | 'EXPIRED' | 'GRACE_PERIOD';
    currentPeriodStart?: Date;
    currentPeriodEnd?: Date;
    autoRenew?: boolean;
  };
  limits: {
    maxStudents: number;
    maxStorageGB: number;
    maxCourses: number;
  };
  settings: {
    enableParentPortal: boolean;
    enableLiveClass: boolean;
    allowSelfRegistration: boolean;
    studentIdPrefix?: string;
    staffIdPrefix?: string;
    studentIdCounter?: number;
    staffIdCounter?: number;
  };
  isDeleted: boolean;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const InstituteSchema = new Schema<IInstitute>(
  {
    name: {
      type: String,
      required: [true, 'Institute name is required'],
      trim: true,
      maxlength: 120,
    },
    subdomain: {
      type: String,
      required: [true, 'Subdomain is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[a-z0-9-]+$/, 'Subdomain can only contain lowercase letters, numbers, and hyphens'],
      minlength: 3,
      maxlength: 50,
      index: true,
    },
    customDomain: {
      type: String,
      sparse: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    logoUrl: { type: String, default: '' },
    brandColor: { type: String, default: '#4f46e5' },
    bannerUrl: { type: String, default: '' },
    contact: {
      email: {
        type: String,
        required: [true, 'Contact email is required'],
        lowercase: true,
        trim: true,
      },
      phone: { type: String, default: '' },
      address: { type: String, default: '' },
      city: { type: String, default: '' },
      country: { type: String, default: '' },
    },
    instituteType: {
      type: String,
      enum: ['SCHOOL', 'COLLEGE', 'COACHING_CENTER', 'UNIVERSITY', 'VOCATIONAL', 'CORPORATE', 'OTHER'],
      default: 'COACHING_CENTER',
    },
    academicClassification: {
      type: String,
      enum: ['SCHOOL', 'COLLEGE', 'COACHING', 'OTHER'],
      default: 'SCHOOL',
      index: true,
    },
    courseTracks: {
      type: [String],
      default: [],
    },
    affiliatedBoardOrUniversity: {
      type: String,
      default: '',
      trim: true,
    },
    academicStructure: {
      primarySystem: { type: String, enum: ['CLASS_BASED', 'SEMESTER_BASED'], default: 'CLASS_BASED' },
      gradingSystem: { type: String, enum: ['MARKS_PERCENTAGE', 'CGPA_SGPA', 'CCE_GRADES'], default: 'MARKS_PERCENTAGE' },
      activeLevelsOrDegrees: { type: [String], default: [] },
    },
    compliance: {
      registrationNumber: { type: String, default: '' },
      taxGstNumber: { type: String, default: '' },
      documentType: { type: String, default: 'Registration Certificate' },
      documentUrl: { type: String, default: '' },
      documents: [
        {
          documentType: { type: String, required: true },
          documentNumber: { type: String, default: '' },
          documentUrl: { type: String, default: '' },
          verificationStatus: {
            type: String,
            enum: ['VERIFIED', 'PENDING', 'REJECTED'],
            default: 'PENDING',
          },
          uploadedAt: { type: Date, default: Date.now },
        },
      ],
      verificationStatus: {
        type: String,
        enum: ['VERIFIED', 'PENDING_REVIEW', 'REJECTED'],
        default: 'PENDING_REVIEW',
      },
      verifiedAt: { type: Date },
      notes: { type: String, default: '' },
    },
    status: {
      type: String,
      enum: Object.values(InstituteStatus),
      default: InstituteStatus.PENDING,
      index: true,
    },
    subscription: {
      plan: { type: String, default: 'Starter Tier' },
      planSlug: { type: String, default: 'starter' },
      billingCycle: { type: String, enum: ['MONTHLY', 'YEARLY'], default: 'MONTHLY' },
      status: {
        type: String,
        enum: ['ACTIVE', 'TRIAL', 'EXPIRED', 'GRACE_PERIOD'],
        default: 'TRIAL',
      },
      currentPeriodStart: { type: Date, default: Date.now },
      currentPeriodEnd: {
        type: Date,
        default: () => new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // 14-day default trial
      },
      autoRenew: { type: Boolean, default: false },
    },
    limits: {
      maxStudents: { type: Number, default: 100 },
      maxStorageGB: { type: Number, default: 10 },
      maxCourses: { type: Number, default: 20 },
    },
    settings: {
      enableParentPortal: { type: Boolean, default: true },
      enableLiveClass: { type: Boolean, default: true },
      allowSelfRegistration: { type: Boolean, default: false },
      studentIdPrefix: { type: String, default: 'STU', trim: true },
      staffIdPrefix: { type: String, default: 'EMP', trim: true },
      studentIdCounter: { type: Number, default: 0 },
      staffIdCounter: { type: Number, default: 0 },
    },
    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date },
  },
  {
    timestamps: true,
  }
);

export const Institute = mongoose.model<IInstitute>('Institute', InstituteSchema);
