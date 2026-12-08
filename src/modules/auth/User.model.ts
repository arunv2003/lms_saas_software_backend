import mongoose, { Document, Schema, Types } from 'mongoose';
import { UserRole } from '../../constants/roles.js';
import { AccountStatus } from '../../constants/status.js';

export interface IUser extends Document {
  instituteId?: Types.ObjectId | null;
  role: UserRole;
  roleId?: Types.ObjectId | null;
  customRoleTitle?: string;
  teacherId?: Types.ObjectId | null;
  studentId?: Types.ObjectId | null;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  passwordHash: string;
  initialPassword?: string;
  avatarUrl?: string;
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
  verificationToken?: string;
  verificationExpires?: Date;
  phoneVerificationCode?: string;
  phoneVerificationExpires?: Date;
  passwordResetToken?: string;
  passwordResetExpires?: Date;
  refreshTokenHash?: string;
  status: AccountStatus;
  profile?: {
    bio?: string;
    gender?: 'MALE' | 'FEMALE' | 'OTHER';
    dateOfBirth?: Date;
    address?: string;
  };
  notificationPreferences?: {
    inApp: boolean;
    email: boolean;
    sms: boolean;
    examReminders: boolean;
    classReminders: boolean;
    assignmentReminders: boolean;
  };
  isDeleted: boolean;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    instituteId: {
      type: Schema.Types.ObjectId,
      ref: 'Institute',
      index: true,
      default: null,
    },
    role: {
      type: String,
      enum: Object.values(UserRole),
      required: [true, 'Role is required'],
      index: true,
    },
    roleId: {
      type: Schema.Types.ObjectId,
      ref: 'Role',
      index: true,
      default: null,
    },
    customRoleTitle: {
      type: String,
      trim: true,
      default: '',
    },
    teacherId: {
      type: Schema.Types.ObjectId,
      ref: 'Teacher',
      index: true,
      default: null,
    },
    studentId: {
      type: Schema.Types.ObjectId,
      ref: 'Student',
      index: true,
      default: null,
    },
    firstName: {
      type: String,
      required: [true, 'First name is required'],
      trim: true,
      maxlength: 60,
    },
    lastName: {
      type: String,
      required: [true, 'Last name is required'],
      trim: true,
      maxlength: 60,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
      index: true,
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required'],
      select: false, // Do not return by default in queries
    },
    initialPassword: {
      type: String,
      default: '',
    },
    avatarUrl: {
      type: String,
      default: ''
    },
    isEmailVerified: {
      type: Boolean, default: false
    },
    isPhoneVerified: {
      type: Boolean, default: false
    },
    verificationToken: {
      type: String, select: false
    },
    verificationExpires: {
      type: Date, select: false
    },
    phoneVerificationCode: {
      type: String, select: false
    },
    phoneVerificationExpires: {
      type: Date, select: false
    },
    passwordResetToken: {
      type: String, select: false
    },
    passwordResetExpires: {
      type: Date, select: false
    },
    refreshTokenHash: {
      type: String, select: false
    },
    status: {
      type: String,
      enum: Object.values(AccountStatus),
      default: AccountStatus.PENDING_VERIFICATION,
      index: true,
    },
    profile: {
      bio: { type: String, default: '' },
      gender: { type: String, enum: ['MALE', 'FEMALE', 'OTHER'] },
      dateOfBirth: { type: Date },
      address: { type: String, default: '' },
    },
    notificationPreferences: {
      inApp: { type: Boolean, default: true },
      email: { type: Boolean, default: true },
      sms: { type: Boolean, default: false },
      examReminders: { type: Boolean, default: true },
      classReminders: { type: Boolean, default: true },
      assignmentReminders: { type: Boolean, default: true },
    },
    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date },
  },
  {
    timestamps: true,
  }
);

// Compound index for multi-tenant unique email constraint
UserSchema.index(
  { email: 1, instituteId: 1 },
  {
    unique: true,
    partialFilterExpression: { isDeleted: false },
  }
);

export const User = mongoose.model<IUser>('User', UserSchema);
