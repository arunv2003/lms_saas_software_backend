import { Types } from 'mongoose';
import { Question, IQuestion, QuestionType, QuestionDifficulty } from './Question.model.js';
import { Exam, IExam, ExamStatus, ResultPublishType } from './Exam.model.js';
import { ExamSubmission, IExamSubmission, SubmissionState } from './ExamSubmission.model.js';
import { Enrollment } from '../enrollment/Enrollment.model.js';
import { UserRole } from '../../constants/roles.js';
import { AppError } from '../../utils/apiResponse.js';

export class AssessmentService {
  /**
   * 1. QUESTION BANK: Create Question
   */
  async createQuestion(data: any, creatorId: string, instituteId: string) {
    const instId = new Types.ObjectId(instituteId);
    const userId = new Types.ObjectId(creatorId);

    // Validate options based on question type
    if (data.type === QuestionType.MCQ) {
      const correctCount = data.options?.filter((o: any) => o.isCorrect).length || 0;
      if (correctCount !== 1) {
        throw new AppError('MCQ question must have exactly one correct option.', 400);
      }
    } else if (data.type === QuestionType.MULTI_SELECT) {
      const correctCount = data.options?.filter((o: any) => o.isCorrect).length || 0;
      if (correctCount < 1) {
        throw new AppError('Multiple-select question must have at least one correct option.', 400);
      }
    } else if (data.type === QuestionType.TRUE_FALSE) {
      if (typeof data.correctBooleanAnswer !== 'boolean') {
        throw new AppError('True/False question must define correctBooleanAnswer (true or false).', 400);
      }
    }

    return await Question.create({
      ...data,
      instituteId: instId,
      createdBy: userId,
      courseId: data.courseId ? new Types.ObjectId(data.courseId) : undefined,
    });
  }

  /**
   * 1. QUESTION BANK: Get Questions with Filters
   */
  async getQuestions(
    instituteId: string,
    filters: { courseId?: string; type?: string; difficulty?: string; category?: string; search?: string }
  ) {
    const query: any = { instituteId: new Types.ObjectId(instituteId) };

    if (filters.courseId) query.courseId = new Types.ObjectId(filters.courseId);
    if (filters.type) query.type = filters.type;
    if (filters.difficulty) query.difficulty = filters.difficulty;
    if (filters.category) query.category = new RegExp(filters.category, 'i');
    if (filters.search) query.questionText = new RegExp(filters.search, 'i');

    return await Question.find(query).sort({ createdAt: -1 }).populate('courseId', 'title');
  }

  /**
   * 1. QUESTION BANK: Delete Question
   */
  async deleteQuestion(questionId: string, instituteId: string) {
    const q = await Question.findOneAndDelete({
      _id: new Types.ObjectId(questionId),
      instituteId: new Types.ObjectId(instituteId),
    });
    if (!q) throw new AppError('Question not found in this institute.', 404);
    return { message: 'Question deleted successfully.' };
  }

  /**
   * 2. EXAM MANAGEMENT: Create Exam (with random selection & result publication rules)
   */
  async createExam(data: any, creatorId: string, instituteId: string) {
    const instId = new Types.ObjectId(instituteId);
    const userId = new Types.ObjectId(creatorId);

    // Validate dates
    const start = new Date(data.startDateTime);
    const end = new Date(data.endDateTime);
    if (end <= start) {
      throw new AppError('Exam endDateTime must be later than startDateTime.', 400);
    }

    // Determine questions
    let finalQuestionIds = data.questionIds?.map((id: string) => new Types.ObjectId(id)) || [];

    if (data.isRandomQuestions && data.courseId) {
      const pool = await Question.find({
        instituteId: instId,
        courseId: new Types.ObjectId(data.courseId),
      }).select('_id');

      const count = Math.min(data.questionPoolCount || 10, pool.length);
      const shuffled = pool.sort(() => 0.5 - Math.random());
      finalQuestionIds = shuffled.slice(0, count).map((q) => q._id);
    }

    const exam = await Exam.create({
      ...data,
      instituteId: instId,
      createdBy: userId,
      courseId: data.courseId ? new Types.ObjectId(data.courseId) : undefined,
      batchId: data.batchId ? new Types.ObjectId(data.batchId) : undefined,
      questionIds: finalQuestionIds,
      startDateTime: start,
      endDateTime: end,
      isResultsPublished: data.resultPublishType === ResultPublishType.IMMEDIATE,
    });

    return exam;
  }

  /**
   * 2. EXAM MANAGEMENT: Get Exams for Instructor / Admin
   */
  async getExams(instituteId: string, courseId?: string) {
    const query: any = { instituteId: new Types.ObjectId(instituteId), isDeleted: false };
    if (courseId) query.courseId = new Types.ObjectId(courseId);

    return await Exam.find(query)
      .sort({ startDateTime: -1 })
      .populate('courseId', 'title')
      .populate('batchId', 'name')
      .populate('createdBy', 'firstName lastName email');
  }

  /**
   * 3. STUDENT EXAM TAKING: Start / Enter Exam Room
   * SECURITY: Strips all correct answer flags, checks deadlines and attempt limits.
   */
  async startExamAttempt(examId: string, studentId: string, instituteId: string) {
    const eId = new Types.ObjectId(examId);
    const sId = new Types.ObjectId(studentId);
    const instId = new Types.ObjectId(instituteId);

    const exam = await Exam.findOne({ _id: eId, instituteId: instId, isDeleted: false })
      .populate('courseId', 'title')
      .populate('questionIds');

    if (!exam) throw new AppError('Exam not found.', 404);

    const now = new Date();
    if (now < exam.startDateTime) {
      throw new AppError(`Exam has not started yet. Opens at ${exam.startDateTime.toISOString()}.`, 400);
    }
    if (now > exam.endDateTime) {
      throw new AppError('Exam window has closed.', 400);
    }

    // Check enrollment if course-bound
    if (exam.courseId) {
      const isEnrolled = await Enrollment.findOne({
        studentId: sId,
        courseId: (exam.courseId as any)._id || exam.courseId,
        status: 'ACTIVE',
      } as any);
      if (!isEnrolled) {
        throw new AppError('Forbidden: You are not actively enrolled in this course.', 403);
      }
    }

    // Check existing submissions & attempt limits
    const existingAttempts = await ExamSubmission.find({
      instituteId: instId,
      studentId: sId,
      examId: eId,
    }).sort({ attemptNumber: 1 });

    // If an attempt is currently IN_PROGRESS, resume it
    const activeAttempt = existingAttempts.find((att) => att.status === SubmissionState.IN_PROGRESS);
    if (activeAttempt) {
      // Check if deadline expired while in progress
      if (now > activeAttempt.deadline) {
        // Auto-finalize attempt
        activeAttempt.status = SubmissionState.AUTO_SUBMITTED;
        activeAttempt.submittedAt = activeAttempt.deadline;
        await activeAttempt.save();
      } else {
        // Return existing active attempt with stripped questions
        return this.formatExamRoomPayload(exam, activeAttempt);
      }
    }

    // Check attempt limit
    if (existingAttempts.length >= exam.maxAttempts) {
      throw new AppError(`Attempt limit reached (${existingAttempts.length}/${exam.maxAttempts}).`, 400);
    }

    // Calculate deadline: startedAt + duration, clamped to exam.endDateTime + gracePeriod
    const startedAt = new Date();
    const durationMs = exam.durationMinutes * 60 * 1000;
    const graceMs = (exam.gracePeriodMinutes || 2) * 60 * 1000;
    const maxAllowedDeadline = new Date(exam.endDateTime.getTime() + graceMs);
    const calculatedDeadline = new Date(startedAt.getTime() + durationMs);
    const deadline = calculatedDeadline < maxAllowedDeadline ? calculatedDeadline : maxAllowedDeadline;

    const newSubmission = await ExamSubmission.create({
      instituteId: instId,
      studentId: sId,
      examId: eId,
      courseId: (exam.courseId as any)?._id,
      batchId: exam.batchId,
      attemptNumber: existingAttempts.length + 1,
      startedAt,
      deadline,
      timeSpentSeconds: 0,
      status: SubmissionState.IN_PROGRESS,
      isResultsReleased: exam.resultPublishType === ResultPublishType.IMMEDIATE,
      answers: [],
      totalScore: 0,
      maxScore: exam.totalMarks,
      percentage: 0,
      passed: false,
    });

    return this.formatExamRoomPayload(exam, newSubmission);
  }

  /**
   * Helper: Strips answer keys and explanation from exam room payload for students
   */
  private formatExamRoomPayload(exam: IExam, submission: IExamSubmission) {
    const sanitizedQuestions = (exam.questionIds as any[]).map((q: any) => ({
      _id: q._id,
      questionText: q.questionText,
      type: q.type,
      marks: q.marks,
      difficulty: q.difficulty,
      // Strip isCorrect from options!
      options: q.options?.map((opt: any) => ({
        id: opt.id,
        text: opt.text,
      })),
    }));

    return {
      exam: {
        _id: exam._id,
        title: exam.title,
        description: exam.description,
        durationMinutes: exam.durationMinutes,
        totalMarks: exam.totalMarks,
        passingMarks: exam.passingMarks,
        maxAttempts: exam.maxAttempts,
        assignmentUploadAllowed: exam.assignmentUploadAllowed,
        instructions: exam.instructions,
      },
      attempt: {
        _id: submission._id,
        attemptNumber: submission.attemptNumber,
        startedAt: submission.startedAt,
        deadline: submission.deadline,
        status: submission.status,
        answers: submission.answers,
      },
      questions: sanitizedQuestions,
    };
  }

  /**
   * 4. STUDENT EXAM SUBMISSION: Server-Side Grading & Anti-Cheat
   */
  async submitExam(
    submissionId: string,
    studentAnswers: Array<{
      questionId: string;
      selectedOptionIds?: string[];
      booleanAnswer?: boolean;
      textAnswer?: string;
      attachmentUrls?: string[];
    }>,
    studentId: string,
    instituteId: string
  ) {
    const subId = new Types.ObjectId(submissionId);
    const sId = new Types.ObjectId(studentId);
    const instId = new Types.ObjectId(instituteId);

    const submission = await ExamSubmission.findOne({
      _id: subId,
      studentId: sId,
      instituteId: instId,
    });

    if (!submission) throw new AppError('Exam attempt not found or unauthorized.', 404);

    if (submission.status !== SubmissionState.IN_PROGRESS) {
      throw new AppError('This exam attempt has already been submitted and cannot be modified.', 400);
    }

    const exam = await Exam.findById(submission.examId).populate('questionIds');
    if (!exam) throw new AppError('Referenced exam not found.', 404);

    const now = new Date();
    const graceMs = (exam.gracePeriodMinutes || 2) * 60 * 1000;
    const isLate = now.getTime() > submission.deadline.getTime() + graceMs;

    const evaluatedAnswers: any[] = [];
    let totalScore = 0;
    let hasDescriptiveQuestions = false;

    const questionMap = new Map<string, any>();
    (exam.questionIds as any[]).forEach((q: any) => {
      questionMap.set(q._id.toString(), q);
    });

    for (const ans of studentAnswers) {
      const q = questionMap.get(ans.questionId);
      if (!q) continue;

      let isCorrect = false;
      let marksAwarded = 0;

      if (q.type === QuestionType.MCQ) {
        const correctOpt = q.options.find((o: any) => o.isCorrect);
        const studentChoice = ans.selectedOptionIds?.[0];
        if (correctOpt && studentChoice === correctOpt.id) {
          isCorrect = true;
          marksAwarded = q.marks;
        } else if (q.negativeMarks && studentChoice) {
          marksAwarded = -q.negativeMarks;
        }
      } else if (q.type === QuestionType.MULTI_SELECT) {
        const correctIds = q.options.filter((o: any) => o.isCorrect).map((o: any) => o.id).sort();
        const studentChoices = (ans.selectedOptionIds || []).sort();
        const isExactMatch =
          correctIds.length === studentChoices.length &&
          correctIds.every((id: string, idx: number) => id === studentChoices[idx]);

        if (isExactMatch) {
          isCorrect = true;
          marksAwarded = q.marks;
        }
      } else if (q.type === QuestionType.TRUE_FALSE) {
        if (ans.booleanAnswer !== undefined && ans.booleanAnswer === q.correctBooleanAnswer) {
          isCorrect = true;
          marksAwarded = q.marks;
        }
      } else if (q.type === QuestionType.SHORT_ANSWER) {
        hasDescriptiveQuestions = true;
        // Check if exact match keywords provided
        if (q.correctShortAnswers?.length > 0 && ans.textAnswer) {
          const matched = q.correctShortAnswers.some(
            (k: string) => k.toLowerCase() === ans.textAnswer?.trim().toLowerCase()
          );
          if (matched) {
            isCorrect = true;
            marksAwarded = q.marks;
          }
        }
      }

      totalScore += marksAwarded;

      evaluatedAnswers.push({
        questionId: q._id,
        questionType: q.type,
        selectedOptionIds: ans.selectedOptionIds || [],
        booleanAnswer: ans.booleanAnswer,
        textAnswer: ans.textAnswer || '',
        attachmentUrls: ans.attachmentUrls || [],
        isCorrect,
        marksAwarded,
        isManuallyGraded: q.type === QuestionType.SHORT_ANSWER ? isCorrect : true,
      });
    }

    const timeSpentSeconds = Math.max(0, Math.floor((now.getTime() - submission.startedAt.getTime()) / 1000));

    submission.answers = evaluatedAnswers;
    submission.submittedAt = now;
    submission.timeSpentSeconds = timeSpentSeconds;
    submission.totalScore = Math.max(0, totalScore);
    submission.percentage = Math.round((submission.totalScore / exam.totalMarks) * 100);
    submission.passed = submission.totalScore >= exam.passingMarks;
    submission.status = isLate
      ? SubmissionState.AUTO_SUBMITTED
      : hasDescriptiveQuestions
      ? SubmissionState.SUBMITTED
      : SubmissionState.EVALUATED;

    // Check Result Publication Settings
    if (exam.resultPublishType === ResultPublishType.IMMEDIATE) {
      submission.isResultsReleased = true;
    } else if (
      exam.resultPublishType === ResultPublishType.SCHEDULED &&
      exam.resultsReleaseDate &&
      now >= exam.resultsReleaseDate
    ) {
      submission.isResultsReleased = true;
    } else {
      submission.isResultsReleased = exam.isResultsPublished;
    }

    await submission.save();

    return {
      submissionId: submission._id,
      status: submission.status,
      totalScore: submission.isResultsReleased ? submission.totalScore : null,
      maxScore: submission.maxScore,
      percentage: submission.isResultsReleased ? submission.percentage : null,
      passed: submission.isResultsReleased ? submission.passed : null,
      isResultsReleased: submission.isResultsReleased,
      timeSpentSeconds,
      submittedAt: submission.submittedAt,
    };
  }

  /**
   * 5. MANUAL GRADING: Teacher Evaluation of Descriptive Answers
   */
  async gradeDescriptiveAnswer(
    submissionId: string,
    questionId: string,
    marksAwarded: number,
    feedback: string,
    teacherId: string,
    instituteId: string
  ) {
    const sub = await ExamSubmission.findOne({
      _id: new Types.ObjectId(submissionId),
      instituteId: new Types.ObjectId(instituteId),
    });
    if (!sub) throw new AppError('Exam submission not found.', 404);

    const targetAnswer = sub.answers.find((a) => a.questionId.toString() === questionId);
    if (!targetAnswer) throw new AppError('Question not found in this submission.', 404);

    const previousScore = sub.totalScore;
    const oldMarks = targetAnswer.marksAwarded || 0;
    targetAnswer.marksAwarded = marksAwarded;
    targetAnswer.teacherFeedback = feedback || '';
    targetAnswer.isManuallyGraded = true;
    targetAnswer.isCorrect = marksAwarded > 0;

    // Recompute total score
    sub.totalScore = sub.answers.reduce((acc, a) => acc + (a.marksAwarded || 0), 0);
    sub.percentage = Math.round((sub.totalScore / sub.maxScore) * 100);

    const exam = await Exam.findById(sub.examId);
    if (exam) {
      sub.passed = sub.totalScore >= exam.passingMarks;
    }

    // Check if all answers are now evaluated
    const allGraded = sub.answers.every((a) => a.isManuallyGraded);
    if (allGraded) {
      sub.status = SubmissionState.EVALUATED;
    }

    sub.gradedBy = new Types.ObjectId(teacherId);
    sub.gradedAt = new Date();

    // Audit Trail
    sub.auditTrail.push({
      action: 'MANUAL_GRADE_UPDATE',
      performedBy: new Types.ObjectId(teacherId),
      previousScore,
      newScore: sub.totalScore,
      reason: `Graded question ${questionId}: marks awarded ${marksAwarded} (was ${oldMarks})`,
      timestamp: new Date(),
    });

    await sub.save();
    return sub;
  }

  /**
   * 6. RESULT PUBLICATION: Control release of student results
   */
  async publishExamResults(examId: string, teacherId: string, instituteId: string) {
    const eId = new Types.ObjectId(examId);
    const instId = new Types.ObjectId(instituteId);

    const exam = await Exam.findOne({ _id: eId, instituteId: instId });
    if (!exam) throw new AppError('Exam not found.', 404);

    exam.isResultsPublished = true;
    await exam.save();

    // Update all submissions to release results
    await ExamSubmission.updateMany(
      { examId: eId, instituteId: instId },
      { $set: { isResultsReleased: true } }
    );

    return { message: 'Exam results published successfully to students.', isResultsPublished: true };
  }

  /**
   * 7. STUDENT VIEW RESULT: View graded result scorecard
   * SECURITY: If results are not released, returns pending notice without answer keys!
   */
  async getStudentExamResult(submissionId: string, studentId: string, instituteId: string) {
    const sub = await ExamSubmission.findOne({
      _id: new Types.ObjectId(submissionId),
      studentId: new Types.ObjectId(studentId),
      instituteId: new Types.ObjectId(instituteId),
    })
      .populate('examId', 'title passingMarks totalMarks resultPublishType isResultsPublished')
      .populate('answers.questionId');

    if (!sub) throw new AppError('Submission not found.', 404);

    if (!sub.isResultsReleased) {
      return {
        _id: sub._id,
        status: sub.status,
        isResultsReleased: false,
        message: 'Exam results have not been published by the instructor yet.',
        submittedAt: sub.submittedAt,
      };
    }

    return sub;
  }

  /**
   * 8. ANALYTICS: Student Performance Analytics for Instructors & Admins
   */
  async getExamAnalytics(examId: string, instituteId: string) {
    const eId = new Types.ObjectId(examId);
    const instId = new Types.ObjectId(instituteId);

    const exam = await Exam.findOne({ _id: eId, instituteId: instId }).populate('questionIds');
    if (!exam) throw new AppError('Exam not found.', 404);

    const submissions = await ExamSubmission.find({
      examId: eId,
      instituteId: instId,
      status: { $in: [SubmissionState.SUBMITTED, SubmissionState.AUTO_SUBMITTED, SubmissionState.EVALUATED] },
    }).populate('studentId', 'firstName lastName email rollNumber avatarUrl');

    const totalCandidates = submissions.length;
    if (totalCandidates === 0) {
      return {
        exam: { _id: exam._id, title: exam.title, totalMarks: exam.totalMarks },
        totalCandidates: 0,
        averageScore: 0,
        passingRate: 0,
        highestScore: 0,
        lowestScore: 0,
        questionAccuracy: [],
      };
    }

    const scores = submissions.map((s) => s.totalScore);
    const highestScore = Math.max(...scores);
    const lowestScore = Math.min(...scores);
    const totalScoreSum = scores.reduce((a, b) => a + b, 0);
    const averageScore = Math.round((totalScoreSum / totalCandidates) * 10) / 10;
    const passedCount = submissions.filter((s) => s.passed).length;
    const passingRate = Math.round((passedCount / totalCandidates) * 100);

    // Question Accuracy Rate
    const questionAccuracy = (exam.questionIds as any[]).map((q: any) => {
      let correctAttempts = 0;
      let totalAttemptsForQ = 0;

      submissions.forEach((sub) => {
        const ans = sub.answers.find((a) => a.questionId.toString() === q._id.toString());
        if (ans) {
          totalAttemptsForQ++;
          if (ans.isCorrect) correctAttempts++;
        }
      });

      const accuracy = totalAttemptsForQ > 0 ? Math.round((correctAttempts / totalAttemptsForQ) * 100) : 0;
      return {
        questionId: q._id,
        questionText: q.questionText,
        type: q.type,
        marks: q.marks,
        accuracyPercentage: accuracy,
        totalAttempts: totalAttemptsForQ,
      };
    });

    return {
      exam: {
        _id: exam._id,
        title: exam.title,
        totalMarks: exam.totalMarks,
        passingMarks: exam.passingMarks,
        durationMinutes: exam.durationMinutes,
      },
      totalCandidates,
      averageScore,
      passingRate,
      highestScore,
      lowestScore,
      questionAccuracy,
      topPerformers: submissions
        .sort((a, b) => b.totalScore - a.totalScore)
        .slice(0, 5)
        .map((s) => ({
          student: s.studentId,
          score: s.totalScore,
          percentage: s.percentage,
          timeSpentSeconds: s.timeSpentSeconds,
        })),
    };
  }
}

export const examService = new AssessmentService();
export const assessmentService = examService;
export const ExamService = AssessmentService;

