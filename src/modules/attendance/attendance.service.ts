import { Types } from 'mongoose';
import { Attendance } from './Attendance.model.js';
import { StaffAttendance } from './StaffAttendance.model.js';
import { User } from '../auth/User.model.js';
import { Student } from '../student/Student.model.js';
import { Teacher } from '../teacher/Teacher.model.js';
import { Batch } from '../batch/Batch.model.js';
import { UserRole } from '../../constants/roles.js';

export class AttendanceService {
  async getAttendance(instituteId: string, batchId: string, dateStr: string) {
    const date = new Date(dateStr);
    date.setUTCHours(0, 0, 0, 0);

    const record = await Attendance.findOne({
      instituteId: new Types.ObjectId(instituteId),
      batchId: new Types.ObjectId(batchId),
      date,
    }).populate('records.studentId', 'firstName lastName email');

    return record;
  }

  async markAttendance(
    instituteId: string,
    markedByUserId: string,
    data: { batchId: string; date: string; records: any[] }
  ) {
    const date = new Date(data.date);
    date.setUTCHours(0, 0, 0, 0);

    const attendance = await Attendance.findOneAndUpdate(
      {
        instituteId: new Types.ObjectId(instituteId),
        batchId: new Types.ObjectId(data.batchId),
        date,
      },
      {
        $set: {
          markedBy: new Types.ObjectId(markedByUserId),
          records: data.records.map((r) => ({
            studentId: new Types.ObjectId(r.studentId),
            status: r.status,
            remarks: r.remarks || '',
          })),
        },
      },
      { upsert: true, new: true }
    );

    return attendance;
  }

  /**
   * Search student attendance and get detailed history filtered by
   * Course, Session (Academic Year), Date range (From Date -> To Date), or Batch.
   */
  async getStudentAttendanceReport(
    instituteId: string,
    params: {
      studentSearch?: string;
      studentUserId?: string;
      batchId?: string;
      courseId?: string;
      session?: string;
      fromDate?: string;
      toDate?: string;
    }
  ) {
    const instId = new Types.ObjectId(instituteId);
    let targetUser: any = null;

    // 1. Identify student user
    if (params.studentUserId) {
      targetUser = await User.findOne({ _id: new Types.ObjectId(params.studentUserId), instituteId: instId });
    } else if (params.studentSearch) {
      const searchRegex = new RegExp(params.studentSearch.trim(), 'i');

      // Check Student collection by studentId or rollNumber first
      const matchedStudent = await Student.findOne({
        instituteId: instId,
        $or: [{ studentId: searchRegex }, { rollNumber: searchRegex }],
      });

      if (matchedStudent) {
        targetUser = await User.findOne({ _id: matchedStudent.userId, instituteId: instId });
      } else {
        // Fallback search User by name or email
        targetUser = await User.findOne({
          instituteId: instId,
          isDeleted: false,
          $or: [{ firstName: searchRegex }, { lastName: searchRegex }, { email: searchRegex }],
        });
      }
    }

    if (!targetUser) {
      return null;
    }

    // 2. Fetch student profile details
    const studentProfile = await Student.findOne({ userId: targetUser._id, instituteId: instId, isDeleted: false });

    // 3. Resolve Batch filter
    let matchBatchIds: Types.ObjectId[] | null = null;
    if (params.batchId) {
      matchBatchIds = [new Types.ObjectId(params.batchId)];
    } else if (params.courseId || params.session) {
      const batchFilter: any = { instituteId: instId, isDeleted: false };
      if (params.courseId) batchFilter.courseId = new Types.ObjectId(params.courseId);
      if (params.session) batchFilter.academicYear = params.session;
      const batches = await Batch.find(batchFilter).select('_id');
      matchBatchIds = batches.map((b) => b._id as Types.ObjectId);
    }

    // 4. Construct Attendance filter
    const attFilter: any = { instituteId: instId };
    if (matchBatchIds && matchBatchIds.length > 0) {
      attFilter.batchId = { $in: matchBatchIds };
    }

    if (params.fromDate || params.toDate) {
      attFilter.date = {};
      if (params.fromDate) {
        const fd = new Date(params.fromDate);
        fd.setUTCHours(0, 0, 0, 0);
        attFilter.date.$gte = fd;
      }
      if (params.toDate) {
        const td = new Date(params.toDate);
        td.setUTCHours(23, 59, 59, 999);
        attFilter.date.$lte = td;
      }
    }

    // 5. Query matching Attendance sessions
    const attendanceDocs = await Attendance.find(attFilter)
      .sort({ date: -1 })
      .populate('batchId', 'name code academicYear')
      .lean();

    const history: Array<{
      date: string;
      batchName: string;
      batchCode: string;
      academicYear?: string;
      status: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';
      remarks: string;
    }> = [];

    attendanceDocs.forEach((doc: any) => {
      const studentRecord = doc.records?.find(
        (r: any) => r.studentId?.toString() === targetUser._id.toString()
      );
      if (studentRecord) {
        history.push({
          date: doc.date ? new Date(doc.date).toISOString().split('T')[0] : '',
          batchName: doc.batchId?.name || 'Class / Batch',
          batchCode: doc.batchId?.code || '',
          academicYear: doc.batchId?.academicYear || '',
          status: studentRecord.status,
          remarks: studentRecord.remarks || '',
        });
      }
    });

    const totalDays = history.length;
    const presentDays = history.filter((h) => h.status === 'PRESENT').length;
    const absentDays = history.filter((h) => h.status === 'ABSENT').length;
    const lateDays = history.filter((h) => h.status === 'LATE').length;
    const excusedDays = history.filter((h) => h.status === 'EXCUSED').length;
    const percentage = totalDays > 0 ? Math.round(((presentDays + lateDays) / totalDays) * 100) : 0;

    return {
      student: {
        _id: targetUser._id,
        name: `${targetUser.firstName || ''} ${targetUser.lastName || ''}`.trim() || 'Student',
        email: targetUser.email || '',
        phone: targetUser.phone || '',
        avatarUrl: targetUser.avatarUrl || '',
        studentId: studentProfile?.studentId || 'N/A',
        rollNumber: studentProfile?.rollNumber || '',
        admissionClass: studentProfile?.admissionClass || '',
        degreeProgram: studentProfile?.degreeProgram || '',
        academicYear: studentProfile?.academicYear || '',
      },
      stats: {
        totalDays,
        presentDays,
        absentDays,
        lateDays,
        excusedDays,
        percentage,
      },
      history,
    };
  }

  /**
   * Fetch staff attendance for a given date, merging with all institute faculty/teachers
   */
  async getStaffAttendance(instituteId: string, dateStr: string) {
    const instId = new Types.ObjectId(instituteId);
    const date = new Date(dateStr);
    date.setUTCHours(0, 0, 0, 0);

    // 1. Fetch all teachers/staff in this institute
    const teachers = await User.find({
      instituteId: instId,
      role: UserRole.TEACHER,
      isDeleted: false,
    })
      .sort({ firstName: 1 })
      .populate('teacherId')
      .lean();

    // 2. Fetch existing staff attendance record for this date
    const existing = await StaffAttendance.findOne({
      instituteId: instId,
      date,
    }).lean();

    // 3. Merge records
    const records = teachers.map((t: any) => {
      const teacherDoc = t.teacherId || {};
      const staffIdCode =
        (typeof teacherDoc === 'object' && teacherDoc.teacherId) ||
        (t.profile && t.profile.teacherId) ||
        '';
      const subject =
        (typeof teacherDoc === 'object' && teacherDoc.subject) ||
        (t.profile && t.profile.subject) ||
        'General';

      const found = existing?.records?.find(
        (r: any) => r.staffUserId?.toString() === t._id?.toString()
      );

      return {
        staffUserId: t._id,
        name: `${t.firstName || ''} ${t.lastName || ''}`.trim() || 'Staff Member',
        email: t.email || '',
        phone: t.phone || '',
        avatarUrl: t.avatarUrl || '',
        staffIdCode,
        subject,
        status: found?.status || 'ABSENT',
        remarks: found?.remarks || '',
      };
    });

    return {
      date: dateStr,
      records,
    };
  }

  /**
   * Mark / override staff attendance
   */
  async markStaffAttendance(
    instituteId: string,
    markedByUserId: string,
    data: { date: string; records: Array<{ staffUserId: string; status: string; remarks?: string }> }
  ) {
    const instId = new Types.ObjectId(instituteId);
    const date = new Date(data.date);
    date.setUTCHours(0, 0, 0, 0);

    const updated = await StaffAttendance.findOneAndUpdate(
      { instituteId: instId, date },
      {
        $set: {
          markedBy: new Types.ObjectId(markedByUserId),
          records: data.records.map((r) => ({
            staffUserId: new Types.ObjectId(r.staffUserId),
            status: r.status,
            remarks: r.remarks || '',
          })),
        },
      },
      { upsert: true, new: true }
    );

    return updated;
  }

  /**
   * Staff Attendance Report / History
   */
  async getStaffAttendanceReport(
    instituteId: string,
    params: { staffUserId?: string; staffSearch?: string; fromDate?: string; toDate?: string }
  ) {
    const instId = new Types.ObjectId(instituteId);
    let targetUser: any = null;

    if (params.staffUserId) {
      targetUser = await User.findOne({ _id: new Types.ObjectId(params.staffUserId), instituteId: instId });
    } else if (params.staffSearch) {
      const searchRegex = new RegExp(params.staffSearch.trim(), 'i');
      const matchedTeacher = await Teacher.findOne({
        instituteId: instId,
        teacherId: searchRegex,
      });
      if (matchedTeacher) {
        targetUser = await User.findOne({ _id: matchedTeacher.userId, instituteId: instId });
      } else {
        targetUser = await User.findOne({
          instituteId: instId,
          role: UserRole.TEACHER,
          isDeleted: false,
          $or: [{ firstName: searchRegex }, { lastName: searchRegex }, { email: searchRegex }],
        });
      }
    }

    if (!targetUser) return null;

    const teacherProfile = await Teacher.findOne({ userId: targetUser._id, instituteId: instId, isDeleted: false });

    const attFilter: any = { instituteId: instId };
    if (params.fromDate || params.toDate) {
      attFilter.date = {};
      if (params.fromDate) {
        const fd = new Date(params.fromDate);
        fd.setUTCHours(0, 0, 0, 0);
        attFilter.date.$gte = fd;
      }
      if (params.toDate) {
        const td = new Date(params.toDate);
        td.setUTCHours(23, 59, 59, 999);
        attFilter.date.$lte = td;
      }
    }

    const docs = await StaffAttendance.find(attFilter).sort({ date: -1 }).lean();

    const history: Array<{
      date: string;
      status: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';
      remarks: string;
    }> = [];

    docs.forEach((doc: any) => {
      const rec = doc.records?.find((r: any) => r.staffUserId?.toString() === targetUser._id.toString());
      if (rec) {
        history.push({
          date: doc.date ? new Date(doc.date).toISOString().split('T')[0] : '',
          status: rec.status,
          remarks: rec.remarks || '',
        });
      }
    });

    const totalDays = history.length;
    const presentDays = history.filter((h) => h.status === 'PRESENT').length;
    const absentDays = history.filter((h) => h.status === 'ABSENT').length;
    const lateDays = history.filter((h) => h.status === 'LATE').length;
    const excusedDays = history.filter((h) => h.status === 'EXCUSED').length;
    const percentage = totalDays > 0 ? Math.round(((presentDays + lateDays) / totalDays) * 100) : 0;

    return {
      staff: {
        _id: targetUser._id,
        name: `${targetUser.firstName || ''} ${targetUser.lastName || ''}`.trim() || 'Staff Member',
        email: targetUser.email || '',
        phone: targetUser.phone || '',
        avatarUrl: targetUser.avatarUrl || '',
        staffId: teacherProfile?.teacherId || 'N/A',
        subject: teacherProfile?.subject || '',
        qualification: teacherProfile?.qualification || '',
      },
      stats: {
        totalDays,
        presentDays,
        absentDays,
        lateDays,
        excusedDays,
        percentage,
      },
      history,
    };
  }
}

export const attendanceService = new AttendanceService();
