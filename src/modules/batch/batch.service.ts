import { Types } from 'mongoose';
import { Batch } from './Batch.model.js';
import { Subject } from './Subject.model.js';
import { Enrollment, EnrollmentStatus } from '../enrollment/Enrollment.model.js';
import { AppError } from '../../utils/apiResponse.js';

export class BatchService {
  async getBatches(instituteId: string) {
    const batches = await Batch.find({ instituteId: new Types.ObjectId(instituteId), isDeleted: false })
      .sort({ createdAt: -1 })
      .populate({
        path: 'courseId',
        select: 'title slug totalSemesters semesters',
        populate: {
          path: 'semesters.subjectIds',
          select: 'name code department',
        },
      })
      .populate('classTeacherId', 'firstName lastName email');

    const withCount = await Promise.all(
      batches.map(async (b) => {
        const studentCount = await Enrollment.countDocuments({
          instituteId: new Types.ObjectId(instituteId),
          batchId: b._id,
          status: EnrollmentStatus.ACTIVE,
        });
        return { ...b.toObject(), enrolledStudentsCount: studentCount };
      })
    );
    return withCount;
  }

  async getBatchById(instituteId: string, batchId: string) {
    const batch = await Batch.findOne({
      _id: batchId,
      instituteId: new Types.ObjectId(instituteId),
      isDeleted: false,
    })
      .populate({
        path: 'courseId',
        select: 'title slug totalSemesters semesters',
        populate: {
          path: 'semesters.subjectIds',
          select: 'name code department',
        },
      })
      .populate('classTeacherId', 'firstName lastName email');

    if (!batch) throw new AppError('Batch not found.', 404);
    return batch;
  }

  async createBatch(instituteId: string, data: any) {
    const existing = await Batch.findOne({
      instituteId: new Types.ObjectId(instituteId),
      code: data.code.toUpperCase().trim(),
      isDeleted: false,
    });
    if (existing) throw new AppError('A batch with this code already exists.', 409);

    return await Batch.create({ ...data, instituteId: new Types.ObjectId(instituteId), code: data.code.toUpperCase().trim() });
  }

  async updateBatch(instituteId: string, batchId: string, data: any) {
    const batch = await Batch.findOneAndUpdate(
      { _id: batchId, instituteId: new Types.ObjectId(instituteId), isDeleted: false },
      { $set: data },
      { new: true }
    );
    if (!batch) throw new AppError('Batch not found.', 404);
    return batch;
  }

  async deleteBatch(instituteId: string, batchId: string) {
    const batch = await Batch.findOneAndUpdate(
      { _id: batchId, instituteId: new Types.ObjectId(instituteId), isDeleted: false },
      { $set: { isDeleted: true } }
    );
    if (!batch) throw new AppError('Batch not found.', 404);
  }

  // Subjects Management
  async getSubjects(instituteId: string) {
    return await Subject.find({ instituteId: new Types.ObjectId(instituteId), isDeleted: false }).sort({ name: 1 });
  }

  async createSubject(instituteId: string, data: any) {
    const existing = await Subject.findOne({
      instituteId: new Types.ObjectId(instituteId),
      code: data.code.toUpperCase().trim(),
      isDeleted: false,
    });
    if (existing) throw new AppError('Subject code already exists.', 409);

    return await Subject.create({ ...data, instituteId: new Types.ObjectId(instituteId), code: data.code.toUpperCase().trim() });
  }

  async updateSubject(instituteId: string, subjectId: string, data: any) {
    const updateData: any = { ...data };
    if (updateData.code) {
      updateData.code = updateData.code.toUpperCase().trim();
      const existing = await Subject.findOne({
        _id: { $ne: subjectId },
        instituteId: new Types.ObjectId(instituteId),
        code: updateData.code,
        isDeleted: false,
      });
      if (existing) throw new AppError('Subject code already exists.', 409);
    }
    const subject = await Subject.findOneAndUpdate(
      { _id: subjectId, instituteId: new Types.ObjectId(instituteId), isDeleted: false },
      { $set: updateData },
      { new: true }
    );
    if (!subject) throw new AppError('Subject not found.', 404);
    return subject;
  }

  async deleteSubject(instituteId: string, subjectId: string) {
    const subject = await Subject.findOneAndUpdate(
      { _id: subjectId, instituteId: new Types.ObjectId(instituteId), isDeleted: false },
      { $set: { isDeleted: true } }
    );
    if (!subject) throw new AppError('Subject not found.', 404);
  }
}

export const batchService = new BatchService();
