import { Types } from 'mongoose';
import { LiveClass, LiveClassStatus } from './LiveClass.model.js';
import { AppError } from '../../utils/apiResponse.js';

export class LiveClassService {
  async getLiveClasses(instituteId: string, query?: { batchId?: string; courseId?: string; status?: string }) {
    const filter: any = { instituteId: new Types.ObjectId(instituteId) };
    if (query?.batchId) filter.batchId = new Types.ObjectId(query.batchId);
    if (query?.courseId) filter.courseId = new Types.ObjectId(query.courseId);
    if (query?.status) filter.status = query.status;

    return await LiveClass.find(filter)
      .sort({ scheduledStartTime: -1 })
      .populate('courseId', 'title')
      .populate('batchId', 'name')
      .populate('instructorId', 'firstName lastName email');
  }

  async createLiveClass(instituteId: string, instructorId: string, data: any) {
    return await LiveClass.create({
      ...data,
      instituteId: new Types.ObjectId(instituteId),
      instructorId: new Types.ObjectId(instructorId),
    });
  }

  async updateLiveClassStatus(instituteId: string, classId: string, status: LiveClassStatus) {
    const updated = await LiveClass.findOneAndUpdate(
      { _id: classId, instituteId: new Types.ObjectId(instituteId) },
      { $set: { status } },
      { new: true }
    );
    if (!updated) throw new AppError('Live class not found.', 404);
    return updated;
  }
}

export const liveClassService = new LiveClassService();
