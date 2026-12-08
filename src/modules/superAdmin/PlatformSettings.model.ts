import mongoose, { Document, Schema } from 'mongoose';

export interface IPlatformSettings extends Document {
  platformName: string;
  supportEmail: string;
  supportPhone?: string;
  currency: string;
  maintenanceMode: boolean;
  defaultTrialDays: number;
  razorpayEnabled: boolean;
  allowedEmailDomains: string[];
  maxFileUploadSizeMB: number;
  updatedAt: Date;
}

const PlatformSettingsSchema = new Schema<IPlatformSettings>(
  {
    platformName: { type: String, default: 'LMS SaaS Platform' },
    supportEmail: { type: String, default: 'support@lmsplatform.com' },
    supportPhone: { type: String, default: '+1 (555) 019-2834' },
    currency: { type: String, default: 'INR' },
    maintenanceMode: { type: Boolean, default: false },
    defaultTrialDays: { type: Number, default: 14 },
    razorpayEnabled: { type: Boolean, default: true },
    allowedEmailDomains: [{ type: String }],
    maxFileUploadSizeMB: { type: Number, default: 100 },
  },
  { timestamps: true }
);

export const PlatformSettings = mongoose.model<IPlatformSettings>(
  'PlatformSettings',
  PlatformSettingsSchema
);
