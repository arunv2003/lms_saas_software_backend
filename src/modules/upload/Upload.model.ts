import mongoose, { Schema, Document } from 'mongoose';

export interface IUpload extends Document {
  filename: string;
  originalName: string;
  mimetype: string;
  size: number;
  url: string; // The generated full URL combining backend URL
  relativePath: string; // The relative path, e.g. /uploads/image.png
  category: 'avatar' | 'logo' | 'course_thumbnail' | 'document' | 'general';
  uploadedBy?: mongoose.Types.ObjectId;
  instituteId?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const UploadSchema = new Schema<IUpload>(
  {
    filename: { type: String, required: true, index: true },
    originalName: { type: String, required: true },
    mimetype: { type: String, required: true },
    size: { type: Number, required: true },
    url: { type: String, required: true },
    relativePath: { type: String, required: true },
    category: {
      type: String,
      enum: ['avatar', 'logo', 'course_thumbnail', 'document', 'general'],
      default: 'general',
      index: true,
    },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    instituteId: { type: Schema.Types.ObjectId, ref: 'Institute', index: true },
  },
  { timestamps: true }
);

export const Upload = mongoose.model<IUpload>('Upload', UploadSchema);
