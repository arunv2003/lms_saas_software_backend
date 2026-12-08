import mongoose, { Document, Schema, Types } from 'mongoose';
import { AttendanceStatus } from './Attendance.model.js';

export interface IStaffAttendance extends Document {
  instituteId: Types.ObjectId;
  date: Date;
  markedBy: Types.ObjectId;
  records: Array<{
    staffUserId: Types.ObjectId;
    status: AttendanceStatus;
    remarks?: string;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

const StaffAttendanceSchema = new Schema<IStaffAttendance>(
  {
    instituteId: { type: Schema.Types.ObjectId, ref: 'Institute', required: true, index: true },
    date: { type: Date, required: true, index: true },
    markedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    records: [
      {
        staffUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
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

StaffAttendanceSchema.index({ instituteId: 1, date: 1 }, { unique: true });

export const StaffAttendance =
  mongoose.models.StaffAttendance ||
  mongoose.model<IStaffAttendance>('StaffAttendance', StaffAttendanceSchema);

