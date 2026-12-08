import { Request, Response, NextFunction } from 'express';
import { assignmentService } from './assignment.service.js';
import { sendResponse } from '../../utils/apiResponse.js';
import {
  createAssignmentSchema,
  submitAssignmentSchema,
  gradeAssignmentSchema,
} from './assignment.validation.js';

export class AssignmentController {
  async createAssignment(req: Request, res: Response, next: NextFunction) {
    try {
      const validatedBody = await createAssignmentSchema.parseAsync(req.body);
      const assignment = await assignmentService.createAssignment(
        validatedBody,
        (req as any).user.id,
        (req as any).tenantId
      );
      sendResponse(res, 201, 'Assignment created successfully.', assignment);
    } catch (err) {
      next(err);
    }
  }

  async getAssignments(req: Request, res: Response, next: NextFunction) {
    try {
      const assignments = await assignmentService.getAssignments((req as any).tenantId, req.query as any);
      sendResponse(res, 200, 'Assignments fetched successfully.', assignments);
    } catch (err) {
      next(err);
    }
  }

  async submitAssignment(req: Request, res: Response, next: NextFunction) {
    try {
      const validatedBody = await submitAssignmentSchema.parseAsync(req.body);
      const submission = await assignmentService.submitAssignment(
        req.params.assignmentId as string,
        (req as any).user.id,
        (req as any).tenantId,
        validatedBody
      );
      sendResponse(res, 200, 'Assignment submitted successfully.', submission);
    } catch (err) {
      next(err);
    }
  }

  async gradeAssignment(req: Request, res: Response, next: NextFunction) {
    try {
      const validatedBody = await gradeAssignmentSchema.parseAsync(req.body);
      const graded = await assignmentService.gradeAssignment(
        req.params.submissionId as string,
        (req as any).user.id,
        validatedBody.score,
        validatedBody.feedback
      );
      sendResponse(res, 200, 'Assignment graded successfully.', graded);
    } catch (err) {
      next(err);
    }
  }
}

export const assignmentController = new AssignmentController();
