import { z } from 'zod';
import { AttendanceStatus } from './Attendance.model.js';

export const attendanceMarkSchema = z.object({
  body: z.object({
    batchId: z.string().regex(/^[0-9a-fA-F]{24}$/),
    date: z.string(), // ISO date or YYYY-MM-DD
    records: z.array(
      z.object({
        studentId: z.string().regex(/^[0-9a-fA-F]{24}$/),
        status: z.enum([AttendanceStatus.PRESENT, AttendanceStatus.ABSENT, AttendanceStatus.LATE, AttendanceStatus.EXCUSED]),
        remarks: z.string().optional(),
      })
    ),
  }),
});
