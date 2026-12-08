import { Types } from 'mongoose';
import { Assignment } from './Assignment.model.js';
import { AssignmentSubmission, SubmissionStatus } from './AssignmentSubmissionAndDoubt.model.js';
import { AppError } from '../../utils/apiResponse.js';

export class AssignmentService {
  async createAssignment(data: any, creatorId: string, instituteId: string) {
    return await Assignment.create({
      ...data,
      instituteId: new Types.ObjectId(instituteId),
      createdBy: new Types.ObjectId(creatorId),
      dueDate: new Date(data.dueDate),
    });
  }

  async getAssignments(instituteId: string, filters: { courseId?: string; batchId?: string }) {
    const query: any = { instituteId: new Types.ObjectId(instituteId), isDeleted: false };
    if (filters.courseId) query.courseId = new Types.ObjectId(filters.courseId);
    if (filters.batchId) query.batchId = new Types.ObjectId(filters.batchId);

    return await Assignment.find(query).sort({ dueDate: 1 }).populate('createdBy', 'firstName lastName');
  }

  async submitAssignment(assignmentId: string, studentId: string, instituteId: string, payload: any) {
    const assignment = await Assignment.findOne({ _id: assignmentId, instituteId, isDeleted: false });
    if (!assignment) throw new AppError('Assignment not found.', 404);

    return await AssignmentSubmission.findOneAndUpdate(
      { assignmentId: new Types.ObjectId(assignmentId), studentId: new Types.ObjectId(studentId) },
      {
        instituteId: new Types.ObjectId(instituteId),
        assignmentId: new Types.ObjectId(assignmentId),
        studentId: new Types.ObjectId(studentId),
        submissionContent: payload.submissionContent,
        attachmentUrls: payload.attachmentUrls || [],
        submittedAt: new Date(),
        status: SubmissionStatus.SUBMITTED,
      },
      { upsert: true, new: true }
    );
  }

  async gradeAssignment(submissionId: string, evaluatorId: string, score: number, feedback?: string) {
    return await AssignmentSubmission.findByIdAndUpdate(
      submissionId,
      {
        score,
        feedback,
        gradedBy: new Types.ObjectId(evaluatorId),
        gradedAt: new Date(),
        status: SubmissionStatus.GRADED,
      },
      { new: true }
    );
  }
}

export const assignmentService = new AssignmentService();
