import { Request, Response, NextFunction } from 'express';
import { examService, assessmentService } from './exam.service.js';
import { sendResponse, AppError } from '../../utils/apiResponse.js';
import {
  createQuestionSchema,
  createExamSchema,
  submitExamSchema,
  gradeDescriptiveAnswerSchema,
} from './exam.validation.js';

export class AssessmentController {
  // 1. Question Bank Controllers
  async createQuestion(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = await createQuestionSchema.parseAsync({ body: req.body });
      const q = await assessmentService.createQuestion(
        parsed.body,
        (req as any).user.id,
        (req as any).tenantId
      );
      sendResponse(res, 201, 'Question created successfully in Question Bank.', q);
    } catch (error) {
      next(error);
    }
  }

  async getQuestions(req: Request, res: Response, next: NextFunction) {
    try {
      const questions = await assessmentService.getQuestions(
        (req as any).tenantId,
        {
          courseId: req.query.courseId as string,
          type: req.query.type as string,
          difficulty: req.query.difficulty as string,
          category: req.query.category as string,
          search: req.query.search as string,
        }
      );
      sendResponse(res, 200, 'Questions fetched successfully.', questions);
    } catch (error) {
      next(error);
    }
  }

  async deleteQuestion(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await assessmentService.deleteQuestion(
        req.params.questionId as string,
        (req as any).tenantId
      );
      sendResponse(res, 200, result.message);
    } catch (error) {
      next(error);
    }
  }

  // 2. Exam Management Controllers
  async createExam(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = await createExamSchema.parseAsync({ body: req.body });
      const exam = await assessmentService.createExam(
        parsed.body,
        (req as any).user.id,
        (req as any).tenantId
      );
      sendResponse(res, 201, 'Exam created and scheduled successfully.', exam);
    } catch (error) {
      next(error);
    }
  }

  async getExams(req: Request, res: Response, next: NextFunction) {
    try {
      const exams = await assessmentService.getExams(
        (req as any).tenantId,
        req.query.courseId as string
      );
      sendResponse(res, 200, 'Exams fetched successfully.', exams);
    } catch (error) {
      next(error);
    }
  }

  // 3. Student Exam Taking Controllers
  async startExamAttempt(req: Request, res: Response, next: NextFunction) {
    try {
      const examRoom = await assessmentService.startExamAttempt(
        req.params.examId as string,
        (req as any).user.id,
        (req as any).tenantId
      );
      sendResponse(res, 200, 'Exam session started.', examRoom);
    } catch (error) {
      next(error);
    }
  }

  async submitExam(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = await submitExamSchema.parseAsync({ body: req.body });
      const result = await assessmentService.submitExam(
        req.params.submissionId as string,
        parsed.body.answers,
        (req as any).user.id,
        (req as any).tenantId
      );
      sendResponse(res, 200, 'Exam submitted and evaluated successfully.', result);
    } catch (error) {
      next(error);
    }
  }

  async getStudentExamResult(req: Request, res: Response, next: NextFunction) {
    try {
      const scorecard = await assessmentService.getStudentExamResult(
        req.params.submissionId as string,
        (req as any).user.id,
        (req as any).tenantId
      );
      sendResponse(res, 200, 'Exam scorecard fetched.', scorecard);
    } catch (error) {
      next(error);
    }
  }

  // 4. Manual Grading & Audit Trail
  async gradeDescriptiveAnswer(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = await gradeDescriptiveAnswerSchema.parseAsync({ body: req.body });
      const updated = await assessmentService.gradeDescriptiveAnswer(
        req.params.submissionId as string,
        req.params.questionId as string,
        parsed.body.marksAwarded,
        parsed.body.feedback,
        (req as any).user.id,
        (req as any).tenantId
      );
      sendResponse(res, 200, 'Descriptive answer graded successfully.', updated);
    } catch (error) {
      next(error);
    }
  }

  // 5. Result Publication Controls
  async publishExamResults(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await assessmentService.publishExamResults(
        req.params.examId as string,
        (req as any).user.id,
        (req as any).tenantId
      );
      sendResponse(res, 200, result.message, result);
    } catch (error) {
      next(error);
    }
  }

  // 6. Analytics
  async getExamAnalytics(req: Request, res: Response, next: NextFunction) {
    try {
      const analytics = await assessmentService.getExamAnalytics(
        req.params.examId as string,
        (req as any).tenantId
      );
      sendResponse(res, 200, 'Exam analytics fetched.', analytics);
    } catch (error) {
      next(error);
    }
  }

}

export const examController = new AssessmentController();
export const assessmentController = examController;
export const ExamController = AssessmentController;

