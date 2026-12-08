import { Types } from 'mongoose';
import { Enrollment, EnrollmentStatus } from './Enrollment.model.js';
import { User } from '../auth/User.model.js';
import { AppError } from '../../utils/apiResponse.js';

export class EnrollmentService {
  async getEnrollments(instituteId: string, query?: { batchId?: string; courseId?: string }) {
    const filter: any = { instituteId: new Types.ObjectId(instituteId) };
    if (query?.batchId) filter.batchId = new Types.ObjectId(query.batchId);
    if (query?.courseId) filter.courseId = new Types.ObjectId(query.courseId);

    return await Enrollment.find(filter)
      .sort({ enrolledAt: -1 })
      .populate({
        path: 'studentId',
        select: 'firstName lastName email phone avatarUrl studentId',
        populate: {
          path: 'studentId',
          model: 'Student',
          select: 'studentId rollNumber admissionClass academicYear',
        },
      })
      .populate('courseId', 'title')
      .populate('batchId', 'name code');
  }

  async enrollStudent(
    instituteId: string,
    data: { studentId?: string; studentIds?: string[]; courseId?: string; batchId?: string }
  ) {
    const instId = new Types.ObjectId(instituteId);
    const targetStudentIds: string[] =
      data.studentIds && data.studentIds.length > 0
        ? data.studentIds
        : data.studentId
        ? [data.studentId]
        : [];

    if (targetStudentIds.length === 0) {
      throw new AppError('At least one student must be specified for enrollment.', 400);
    }

    const batchObjId = data.batchId ? new Types.ObjectId(data.batchId) : undefined;
    const courseObjId = data.courseId ? new Types.ObjectId(data.courseId) : undefined;

    const results = [];
    for (const sid of targetStudentIds) {
      const student = await User.findOne({ _id: sid, instituteId: instId, isDeleted: false });
      if (!student) continue;

      const filter: any = {
        instituteId: instId,
        studentId: new Types.ObjectId(sid),
      };
      if (courseObjId) {
        filter.courseId = courseObjId;
      }

      const enrollment = await Enrollment.findOneAndUpdate(
        filter,
        {
          $set: {
            ...(batchObjId && { batchId: batchObjId }),
            ...(courseObjId && { courseId: courseObjId }),
            status: EnrollmentStatus.ACTIVE,
            enrolledAt: new Date(),
          },
        },
        { upsert: true, new: true }
      );
      results.push(enrollment);
    }

    return results.length === 1 ? results[0] : results;
  }
}

export const enrollmentService = new EnrollmentService();
