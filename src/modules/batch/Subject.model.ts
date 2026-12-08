import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ISubject extends Document {
  instituteId: Types.ObjectId;
  name: string;
  code: string;
  description: string;
  department: string;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const SubjectSchema = new Schema<ISubject>(
  {
    instituteId: { type: Schema.Types.ObjectId, ref: 'Institute', required: true, index: true },
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    department: { type: String, default: '' },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

SubjectSchema.index({ instituteId: 1, code: 1 }, { unique: true, partialFilterExpression: { isDeleted: false } });

export const Subject = mongoose.models.Subject || mongoose.model<ISubject>('Subject', SubjectSchema);
