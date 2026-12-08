import mongoose, { Document, Schema, Types } from 'mongoose';

export enum AttendanceStatus {
  PRESENT = 'PRESENT',
  ABSENT = 'ABSENT',
  LATE = 'LATE',
  EXCUSED = 'EXCUSED',
}

export interface IAttendance extends Document {
  instituteId: Types.ObjectId;
  batchId: Types.ObjectId;
  date: Date;
  markedBy: Types.ObjectId;
  records: Array<{
    studentId: Types.ObjectId;
    status: AttendanceStatus;
    remarks?: string;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

const AttendanceSchema = new Schema<IAttendance>(
  {
    instituteId: { type: Schema.Types.ObjectId, ref: 'Institute', required: true, index: true },
    batchId: { type: Schema.Types.ObjectId, ref: 'Batch', required: true, index: true },
    date: { type: Date, required: true, index: true },
    markedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    records: [
      {
        studentId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        status: {
          type: String,
          enum: Object.values(AttendanceStatus),
          default: AttendanceStatus.PRESENT,
        },
        remarks: { type: String, default: '' },
      },
    ],
  },
  { timestamps: true }
);

AttendanceSchema.index({ instituteId: 1, batchId: 1, date: 1 }, { unique: true });

export const Attendance = mongoose.models.Attendance || mongoose.model<IAttendance>('Attendance', AttendanceSchema);
