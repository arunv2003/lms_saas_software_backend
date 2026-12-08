import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ICertificate extends Document {
  instituteId: Types.ObjectId;
  studentId: Types.ObjectId;
  courseId: Types.ObjectId;
  certificateNumber: string;
  issueDate: Date;
  verificationUrl: string;
  pdfUrl?: string;
  createdAt: Date;
  updatedAt: Date;
}

const CertificateSchema = new Schema<ICertificate>(
  {
    instituteId: { type: Schema.Types.ObjectId, ref: 'Institute', required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    certificateNumber: { type: String, required: true, unique: true, index: true },
    issueDate: { type: Date, default: Date.now },
    verificationUrl: { type: String, default: '' },
    pdfUrl: { type: String, default: '' },
  },
  { timestamps: true }
);

CertificateSchema.index({ instituteId: 1, studentId: 1, courseId: 1 }, { unique: true });

export const Certificate = mongoose.model<ICertificate>('Certificate', CertificateSchema);
