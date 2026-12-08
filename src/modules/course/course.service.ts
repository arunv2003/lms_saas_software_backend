import { Types } from 'mongoose';
import { Course } from './Course.model.js';
import { AppError } from '../../utils/apiResponse.js';
import { paymentService } from '../payment/payment.service.js';

export class CourseService {
  async getCourses(instituteId: string, query?: { search?: string; status?: string }) {
    const filter: any = { instituteId: new Types.ObjectId(instituteId), isDeleted: false };
    if (query?.status && query.status !== 'ALL') filter.status = query.status;
    if (query?.search) filter.title = new RegExp(query.search.trim(), 'i');

    return await Course.find(filter)
      .sort({ createdAt: -1 })
      .populate('subjectId', 'name code department')
      .populate('subjectIds', 'name code department')
      .populate('semesters.subjectIds', 'name code department')
      .populate('categoryId', 'name slug')
      .populate('instructorIds', 'firstName lastName email avatarUrl');
  }

  async getCourseById(instituteId: string, courseId: string) {
    const course = await Course.findOne({
      _id: courseId,
      instituteId: new Types.ObjectId(instituteId),
      isDeleted: false,
    })
      .populate('subjectId', 'name code department')
      .populate('subjectIds', 'name code department')
      .populate('semesters.subjectIds', 'name code department')
      .populate('categoryId', 'name slug')
      .populate('instructorIds', 'firstName lastName email avatarUrl');

    if (!course) throw new AppError('Course not found.', 404);
    return course;
  }

  async createCourse(instituteId: string, data: any) {
    await paymentService.checkInstituteLimits(instituteId, 'COURSES');

    const slug = data.slug.toLowerCase().trim();
    const existing = await Course.findOne({
      instituteId: new Types.ObjectId(instituteId),
      slug,
      isDeleted: false,
    });
    if (existing) throw new AppError('A course with this slug already exists in your institute.', 409);

    // Sync subjectIds from semesters if provided
    if (Array.isArray(data.semesters) && data.semesters.length > 0) {
      const allSubIds = new Set<string>();
      data.semesters.forEach((sem: any) => {
        if (Array.isArray(sem.subjectIds)) {
          sem.subjectIds.forEach((id: string) => allSubIds.add(id.toString()));
        }
      });
      if (allSubIds.size > 0 && (!data.subjectIds || data.subjectIds.length === 0)) {
        data.subjectIds = Array.from(allSubIds);
      }
    }

    return await Course.create({ ...data, instituteId: new Types.ObjectId(instituteId), slug });
  }

  async updateCourse(instituteId: string, courseId: string, data: any) {
    // Sync subjectIds from semesters if provided
    if (Array.isArray(data.semesters) && data.semesters.length > 0) {
      const allSubIds = new Set<string>();
      data.semesters.forEach((sem: any) => {
        if (Array.isArray(sem.subjectIds)) {
          sem.subjectIds.forEach((id: string) => allSubIds.add(id.toString()));
        }
      });
      if (allSubIds.size > 0) {
        data.subjectIds = Array.from(allSubIds);
      }
    }

    const course = await Course.findOneAndUpdate(
      { _id: courseId, instituteId: new Types.ObjectId(instituteId), isDeleted: false },
      { $set: data },
      { new: true }
    );
    if (!course) throw new AppError('Course not found.', 404);
    return course;
  }

  async deleteCourse(instituteId: string, courseId: string) {
    const course = await Course.findOneAndUpdate(
      { _id: courseId, instituteId: new Types.ObjectId(instituteId), isDeleted: false },
      { $set: { isDeleted: true } }
    );
    if (!course) throw new AppError('Course not found.', 404);
  }
}

export const courseService = new CourseService();
