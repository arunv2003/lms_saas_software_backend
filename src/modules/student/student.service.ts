import { Types } from 'mongoose';
import { Course, CourseStatus } from '../course/Course.model.js';
import { Chapter, Lesson } from '../course/ChapterAndLesson.model.js';
import { Enrollment, EnrollmentStatus } from '../enrollment/Enrollment.model.js';
import { LessonProgress } from '../course/LessonProgress.model.js';
import { LiveClass } from '../liveClass/LiveClass.model.js';
import { Assignment } from '../assignment/Assignment.model.js';
import {
  AssignmentSubmission,
  DoubtDiscussion,
  SubmissionStatus,
} from '../assignment/AssignmentSubmissionAndDoubt.model.js';
import { Question } from '../exam/Question.model.js';
import { Exam } from '../exam/Exam.model.js';
import { ExamSubmission } from '../exam/ExamSubmission.model.js';
import { Attendance, AttendanceStatus } from '../attendance/Attendance.model.js';
import { Certificate } from '../certificate/Certificate.model.js';
import { PaymentTransaction } from '../payment/PaymentTransaction.model.js';
import { CourseReview } from '../course/CourseReview.model.js';
import { Notification } from '../communication/Notification.model.js';
import { User } from '../auth/User.model.js';
import { Batch } from '../batch/Batch.model.js';
import { Student } from './Student.model.js';
import { AppError } from '../../utils/apiResponse.js';

export class StudentService {
  /**
   * Helper: verify student has active enrollment for a course
   */
  async verifyEnrollment(studentId: string, courseId: string, instituteId: string) {
    const enrollment = await Enrollment.findOne({
      studentId: new Types.ObjectId(studentId),
      courseId: new Types.ObjectId(courseId),
      instituteId: new Types.ObjectId(instituteId),
      status: { $in: [EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED] },
    });

    if (!enrollment) {
      throw new AppError('Forbidden: You are not actively enrolled in this course.', 403);
    }
    return enrollment;
  }

  /**
   * 1. Student Dashboard Overview
   */
  async getDashboard(studentId: string, instituteId: string) {
    const sId = new Types.ObjectId(studentId);
    const instId = new Types.ObjectId(instituteId);

    // Active enrollments
    const enrollments = await Enrollment.find({
      studentId: sId,
      instituteId: instId,
      status: { $in: [EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED] },
    }).populate('courseId', 'title slug thumbnail pricing level');

    const courseIds = enrollments.map((e) => e.courseId?._id).filter(Boolean);
    const batchIds = enrollments.map((e) => e.batchId).filter(Boolean);

    const [
      completedLessonsCount,
      certificatesCount,
      upcomingLiveClasses,
      pendingAssignments,
      recentAnnouncements,
    ] = await Promise.all([
      LessonProgress.countDocuments({
        studentId: sId,
        instituteId: instId,
        isCompleted: true,
      }),
      Certificate.countDocuments({
        studentId: sId,
        instituteId: instId,
      }),
      LiveClass.find({
        instituteId: instId,
        $or: [{ courseId: { $in: courseIds } }, { batchId: { $in: batchIds } }],
        scheduledStartTime: { $gte: new Date(new Date().setHours(0, 0, 0, 0)) },
      })
        .sort({ scheduledStartTime: 1 })
        .limit(3)
        .populate('courseId', 'title')
        .populate('instructorId', 'firstName lastName avatarUrl'),
      Assignment.find({
        instituteId: instId,
        $or: [{ courseId: { $in: courseIds } }, { batchId: { $in: batchIds } }],
        dueDate: { $gte: new Date() },
        isDeleted: false,
      })
        .sort({ dueDate: 1 })
        .limit(4)
        .populate('courseId', 'title'),
      Notification.find({
        instituteId: instId,
        $or: [{ userId: sId }, { userId: null }],
      })
        .sort({ createdAt: -1 })
        .limit(5),
    ]);

    // Average progress calculation
    const avgProgress =
      enrollments.length > 0
        ? Math.round(
            enrollments.reduce((acc, curr) => acc + (curr.completionPercentage || 0), 0) /
              enrollments.length
          )
        : 0;

    return {
      kpis: {
        enrolledCoursesCount: enrollments.length,
        averageProgress: avgProgress,
        completedLessonsCount,
        certificatesEarned: certificatesCount,
      },
      enrollments,
      upcomingLiveClasses,
      pendingAssignments,
      recentAnnouncements,
    };
  }

  /**
   * 2. Enrolled Courses List
   */
  async getEnrolledCourses(studentId: string, instituteId: string) {
    return await Enrollment.find({
      studentId: new Types.ObjectId(studentId),
      instituteId: new Types.ObjectId(instituteId),
    })
      .sort({ enrolledAt: -1 })
      .populate({
        path: 'courseId',
        select: 'title slug description pricing level thumbnail instructorIds',
        populate: { path: 'instructorIds', select: 'firstName lastName avatarUrl' },
      })
      .populate('batchId', 'name code');
  }

  /**
   * 2b. Browse Available Courses Catalog with Enrollment Status
   */
  async getCatalogCourses(studentId: string, instituteId: string) {
    const instId = new Types.ObjectId(instituteId);
    const sId = new Types.ObjectId(studentId);

    const [allCourses, myEnrollments] = await Promise.all([
      Course.find({ instituteId: instId, status: CourseStatus.PUBLISHED, isDeleted: false })
        .populate('instructorIds', 'firstName lastName avatarUrl')
        .sort({ createdAt: -1 }),
      Enrollment.find({ studentId: sId, instituteId: instId, status: EnrollmentStatus.ACTIVE }),
    ]);

    const enrolledCourseIds = new Set(myEnrollments.map((e) => e.courseId?.toString()));

    return allCourses.map((c) => ({
      ...c.toObject(),
      isEnrolled: enrolledCourseIds.has(c._id.toString()),
    }));
  }

  /**
   * 3. Course Details & Chapter/Lesson Navigation
   */
  async getCourseCurriculum(courseId: string, studentId: string, instituteId: string) {
    const sId = new Types.ObjectId(studentId);
    const cId = new Types.ObjectId(courseId);
    const instId = new Types.ObjectId(instituteId);

    const course = await Course.findOne({ _id: cId, instituteId: instId, isDeleted: false })
      .populate('instructorIds', 'firstName lastName avatarUrl')
      .populate('categoryId', 'name');

    if (!course) throw new AppError('Course not found.', 404);

    const enrollment = await Enrollment.findOne({
      studentId: sId,
      courseId: cId,
      instituteId: instId,
      status: { $in: [EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED] },
    });

    const isEnrolled = !!enrollment;

    const chapters = await Chapter.find({ courseId: cId, instituteId: instId }).sort({
      orderIndex: 1,
    });
    const lessons = await Lesson.find({ courseId: cId, instituteId: instId }).sort({
      orderIndex: 1,
    });

    // Fetch student's progress on these lessons
    const progressList = await LessonProgress.find({
      studentId: sId,
      courseId: cId,
      instituteId: instId,
    });
    const progressMap = new Map(progressList.map((p) => [p.lessonId.toString(), p]));

    const curriculum = chapters.map((chap) => {
      const chapLessons = lessons
        .filter((l) => l.chapterId.toString() === chap._id.toString())
        .map((les) => {
          const prog = progressMap.get(les._id.toString());
          const isAccessible = isEnrolled || les.isFreePreview;
          return {
            _id: les._id,
            title: les.title,
            contentType: les.contentType,
            videoDurationSeconds: les.videoDurationSeconds,
            isFreePreview: les.isFreePreview,
            orderIndex: les.orderIndex,
            isLocked: !isAccessible,
            isCompleted: prog?.isCompleted || false,
            lastWatchedSecond: prog?.lastWatchedSecond || 0,
            // Do not leak protected video/document links if locked
            videoUrl: isAccessible ? les.videoUrl : undefined,
            documentUrl: isAccessible ? les.documentUrl : undefined,
            externalLink: isAccessible ? les.externalLink : undefined,
          };
        });

      return {
        _id: chap._id,
        title: chap.title,
        description: chap.description,
        orderIndex: chap.orderIndex,
        lessons: chapLessons,
      };
    });

    return {
      course,
      isEnrolled,
      completionPercentage: enrollment?.completionPercentage || 0,
      curriculum,
    };
  }

  /**
   * 4. Secure Lesson Content Playback & Viewer
   */
  async getLessonContent(lessonId: string, studentId: string, instituteId: string) {
    const sId = new Types.ObjectId(studentId);
    const lesId = new Types.ObjectId(lessonId);
    const instId = new Types.ObjectId(instituteId);

    const lesson = await Lesson.findOne({ _id: lesId, instituteId: instId });
    if (!lesson) throw new AppError('Lesson not found.', 404);

    if (!lesson.isFreePreview) {
      await this.verifyEnrollment(studentId, lesson.courseId.toString(), instituteId);
    }

    const progress = await LessonProgress.findOne({
      studentId: sId,
      lessonId: lesId,
      instituteId: instId,
    });

    return {
      lesson,
      progress: progress || { isCompleted: false, lastWatchedSecond: 0 },
    };
  }

  /**
   * 5. Track Lesson Progress & Certificate Auto-Award
   */
  async trackLessonProgress(
    lessonId: string,
    studentId: string,
    instituteId: string,
    data: { completed?: boolean; lastWatchedSecond?: number }
  ) {
    const sId = new Types.ObjectId(studentId);
    const lesId = new Types.ObjectId(lessonId);
    const instId = new Types.ObjectId(instituteId);

    const lesson = await Lesson.findOne({ _id: lesId, instituteId: instId });
    if (!lesson) throw new AppError('Lesson not found.', 404);

    const enrollment = await this.verifyEnrollment(studentId, lesson.courseId.toString(), instituteId);

    let progress = await LessonProgress.findOne({
      studentId: sId,
      lessonId: lesId,
      instituteId: instId,
    });

    if (!progress) {
      progress = new LessonProgress({
        instituteId: instId,
        studentId: sId,
        courseId: lesson.courseId,
        lessonId: lesId,
        isCompleted: !!data.completed,
        completedAt: data.completed ? new Date() : undefined,
        lastWatchedSecond: data.lastWatchedSecond || 0,
      });
    } else {
      if (data.completed !== undefined) {
        progress.isCompleted = data.completed;
        if (data.completed) {
          progress.completedAt = new Date();
        }
      }
      if (data.lastWatchedSecond !== undefined) {
        progress.lastWatchedSecond = Math.max(progress.lastWatchedSecond, data.lastWatchedSecond);
      }
    }
    await progress.save();

    // Recalculate total course progress
    const totalLessons = await Lesson.countDocuments({
      courseId: lesson.courseId,
      instituteId: instId,
    });
    const completedCount = await LessonProgress.countDocuments({
      courseId: lesson.courseId,
      studentId: sId,
      instituteId: instId,
      isCompleted: true,
    });

    const completionPercentage =
      totalLessons > 0 ? Math.min(100, Math.round((completedCount / totalLessons) * 100)) : 100;

    enrollment.completionPercentage = completionPercentage;

    let certificateCreated = false;
    if (completionPercentage >= 100) {
      enrollment.status = EnrollmentStatus.COMPLETED;
      enrollment.completedAt = new Date();

      // Check / generate Certificate
      const existingCert = await Certificate.findOne({
        studentId: sId,
        courseId: lesson.courseId,
        instituteId: instId,
      });

      if (!existingCert) {
        const certNo = `CERT-${Date.now().toString(36).toUpperCase()}-${Math.floor(
          1000 + Math.random() * 9000
        )}`;
        await Certificate.create({
          instituteId: instId,
          studentId: sId,
          courseId: lesson.courseId,
          certificateNumber: certNo,
          issueDate: new Date(),
          verificationUrl: `/verify-certificate/${certNo}`,
        });
        certificateCreated = true;
      }
    }

    await enrollment.save();

    return {
      progress,
      completionPercentage,
      certificateCreated,
    };
  }

  /**
   * 6. Continue Learning
   */
  async getContinueLearning(studentId: string, instituteId: string) {
    const sId = new Types.ObjectId(studentId);
    const instId = new Types.ObjectId(instituteId);

    // Find the most recently updated progress
    const lastProgress = await LessonProgress.findOne({ studentId: sId, instituteId: instId })
      .sort({ updatedAt: -1 })
      .populate('courseId', 'title slug thumbnail')
      .populate('lessonId', 'title contentType videoDurationSeconds orderIndex');

    if (lastProgress && lastProgress.courseId && lastProgress.lessonId) {
      return {
        course: lastProgress.courseId,
        lesson: lastProgress.lessonId,
        lastWatchedSecond: lastProgress.lastWatchedSecond,
        isCompleted: lastProgress.isCompleted,
      };
    }

    // Fallback: First enrolled course and its first lesson
    const firstEnrollment = await Enrollment.findOne({
      studentId: sId,
      instituteId: instId,
      status: EnrollmentStatus.ACTIVE,
    }).populate('courseId', 'title slug thumbnail');

    if (!firstEnrollment || !firstEnrollment.courseId) return null;

    const firstLesson = await Lesson.findOne({
      courseId: firstEnrollment.courseId._id,
      instituteId: instId,
    }).sort({ orderIndex: 1 });

    return {
      course: firstEnrollment.courseId,
      lesson: firstLesson,
      lastWatchedSecond: 0,
      isCompleted: false,
    };
  }

  /**
   * 7. Live Classes Schedule & Joining Links
   */
  async getLiveClasses(studentId: string, instituteId: string) {
    const sId = new Types.ObjectId(studentId);
    const instId = new Types.ObjectId(instituteId);

    const enrollments = await Enrollment.find({ studentId: sId, instituteId: instId });
    const courseIds = enrollments.map((e) => e.courseId).filter(Boolean);
    const batchIds = enrollments.map((e) => e.batchId).filter(Boolean);

    return await LiveClass.find({
      instituteId: instId,
      $or: [{ courseId: { $in: courseIds } }, { batchId: { $in: batchIds } }],
    })
      .sort({ scheduledStartTime: 1 })
      .populate('courseId', 'title')
      .populate('batchId', 'name')
      .populate('instructorId', 'firstName lastName avatarUrl');
  }

  /**
   * 8. Assignments & Submissions
   */
  async getAssignments(studentId: string, instituteId: string) {
    const sId = new Types.ObjectId(studentId);
    const instId = new Types.ObjectId(instituteId);

    const enrollments = await Enrollment.find({ studentId: sId, instituteId: instId });
    const courseIds = enrollments.map((e) => e.courseId).filter(Boolean);
    const batchIds = enrollments.map((e) => e.batchId).filter(Boolean);

    const assignments = await Assignment.find({
      instituteId: instId,
      $or: [{ courseId: { $in: courseIds } }, { batchId: { $in: batchIds } }],
      isDeleted: false,
    })
      .sort({ dueDate: -1 })
      .populate('courseId', 'title')
      .populate('batchId', 'name');

    // Attach student submissions
    const submissions = await AssignmentSubmission.find({
      studentId: sId,
      instituteId: instId,
    });
    const subMap = new Map(submissions.map((s: any) => [s.assignmentId.toString(), s]));

    return assignments.map((a: any) => {
      const sub: any = subMap.get(a._id.toString());
      return {
        _id: a._id,
        title: a.title,
        description: a.description,
        dueDate: a.dueDate,
        maxScore: a.maxScore,
        course: a.courseId,
        batch: a.batchId,
        attachmentUrls: a.attachmentUrls,
        submission: sub
          ? {
              _id: sub._id,
              status: sub.status,
              submittedFileUrls: sub.fileUrls,
              notes: sub.submissionText,
              submittedAt: sub.submittedAt,
              marksAwarded: sub.marksAwarded,
              feedback: sub.feedback,
              gradedAt: sub.gradedAt,
            }
          : null,
      };
    });
  }

  async submitAssignment(
    assignmentId: string,
    studentId: string,
    instituteId: string,
    data: { submittedFileUrls: string[]; notes?: string }
  ) {
    const sId = new Types.ObjectId(studentId);
    const aId = new Types.ObjectId(assignmentId);
    const instId = new Types.ObjectId(instituteId);

    const assignment = await Assignment.findOne({ _id: aId, instituteId: instId, isDeleted: false });
    if (!assignment) throw new AppError('Assignment not found.', 404);

    let submission = await AssignmentSubmission.findOne({
      assignmentId: aId,
      studentId: sId,
      instituteId: instId,
    });

    if (submission && submission.status === SubmissionStatus.GRADED) {
      throw new AppError('Assignment has already been graded and cannot be re-submitted.', 400);
    }

    if (!submission) {
      submission = new AssignmentSubmission({
        instituteId: instId,
        assignmentId: aId,
        studentId: sId,
        fileUrls: data.submittedFileUrls || [],
        submissionText: data.notes || '',
        status: SubmissionStatus.SUBMITTED,
        submittedAt: new Date(),
      });
    } else {
      submission.fileUrls = data.submittedFileUrls || submission.fileUrls;
      submission.submissionText = data.notes || submission.submissionText;
      submission.status = SubmissionStatus.SUBMITTED;
      submission.submittedAt = new Date();
    }

    // Security: Student CANNOT modify marksAwarded, feedback or gradedBy!
    await submission.save();
    return submission;
  }

  /**
   * 9. Online Quizzes & Examinations
   */
  async getExams(studentId: string, instituteId: string) {
    const sId = new Types.ObjectId(studentId);
    const instId = new Types.ObjectId(instituteId);

    const enrollments = await Enrollment.find({ studentId: sId, instituteId: instId });
    const courseIds = enrollments.map((e) => e.courseId).filter(Boolean);
    const batchIds = enrollments.map((e) => e.batchId).filter(Boolean);

    const exams = await Exam.find({
      instituteId: instId,
      $or: [{ courseId: { $in: courseIds } }, { batchId: { $in: batchIds } }],
      isDeleted: false,
    })
      .sort({ startDateTime: -1 })
      .populate('courseId', 'title')
      .populate('batchId', 'name');

    const submissions = await ExamSubmission.find({ studentId: sId, instituteId: instId });
    const subMap = new Map(submissions.map((s: any) => [s.examId.toString(), s]));

    return exams.map((ex: any) => {
      const sub: any = subMap.get(ex._id.toString());
      return {
        _id: ex._id,
        title: ex.title,
        durationMinutes: ex.durationMinutes,
        totalMarks: ex.totalMarks,
        passingMarks: ex.passingMarks,
        startDateTime: ex.startDateTime,
        endDateTime: ex.endDateTime,
        status: ex.status,
        course: ex.courseId,
        batch: ex.batchId,
        attempt: sub
          ? {
              submittedAt: sub.submittedAt,
              totalScore: sub.totalScore,
              passed: sub.passed,
              percentage: sub.percentage !== undefined ? sub.percentage : (ex.totalMarks ? Number(((sub.totalScore / ex.totalMarks) * 100).toFixed(1)) : 0),
              theoryScore: sub.theoryScore,
              practicalScore: sub.practicalScore,
              status: sub.status,
            }
          : null,
      };
    });
  }

  async getExamRoom(examId: string, studentId: string, instituteId: string) {
    const sId = new Types.ObjectId(studentId);
    const exId = new Types.ObjectId(examId);
    const instId = new Types.ObjectId(instituteId);

    const exam = await Exam.findOne({ _id: exId, instituteId: instId, isDeleted: false })
      .populate('courseId', 'title')
      .populate('batchId', 'name');
    if (!exam) throw new AppError('Exam not found.', 404);

    // Check if already attempted
    const existingSubmission = await ExamSubmission.findOne({
      examId: exId,
      studentId: sId,
      instituteId: instId,
    });
    if (existingSubmission) {
      return {
        exam,
        alreadyAttempted: true,
        submission: existingSubmission,
      };
    }

    // Fetch questions without leaking answers!
    const questions = await Question.find({
      instituteId: instId,
      courseId: exam.courseId,
    }).select('-explanation');

    const sanitizedQuestions = questions.map((q: any) => ({
      _id: q._id,
      questionText: q.questionText,
      type: q.type,
      marks: q.marks,
      options: q.options.map((opt: any) => ({
        id: opt.id,
        text: opt.text,
        // STRICT SECURITY: Do NOT expose isCorrect!
      })),
    }));

    return {
      exam,
      alreadyAttempted: false,
      questions: sanitizedQuestions,
    };
  }

  async submitExam(
    examId: string,
    studentId: string,
    instituteId: string,
    submittedAnswers: Array<{ questionId: string; selectedOptionId?: string; textAnswer?: string }>
  ) {
    const sId = new Types.ObjectId(studentId);
    const exId = new Types.ObjectId(examId);
    const instId = new Types.ObjectId(instituteId);

    const exam = await Exam.findOne({ _id: exId, instituteId: instId, isDeleted: false });
    if (!exam) throw new AppError('Exam not found.', 404);

    const existingSubmission = await ExamSubmission.findOne({
      examId: exId,
      studentId: sId,
      instituteId: instId,
    });
    if (existingSubmission) {
      throw new AppError('You have already submitted this exam.', 400);
    }

    // Server-side Score Calculation against true questions
    const questionIds = submittedAnswers.map((a) => new Types.ObjectId(a.questionId));
    const questions = await Question.find({ _id: { $in: questionIds }, instituteId: instId });
    const questionMap = new Map(questions.map((q: any) => [q._id.toString(), q]));

    let calculatedScore = 0;
    const evaluatedAnswers = submittedAnswers.map((ans) => {
      const q: any = questionMap.get(ans.questionId);
      if (!q) {
        return {
          questionId: new Types.ObjectId(ans.questionId),
          selectedOptionId: ans.selectedOptionId,
          textAnswer: ans.textAnswer,
          isCorrect: false,
          marksAwarded: 0,
        };
      }

      // Check MCQ answer
      const correctOpt = q.options.find((o: any) => o.isCorrect);
      const isCorrect = !!correctOpt && correctOpt.id === ans.selectedOptionId;
      const marks = isCorrect ? q.marks : 0;
      calculatedScore += marks;

      return {
        questionId: q._id,
        selectedOptionId: ans.selectedOptionId,
        textAnswer: ans.textAnswer,
        isCorrect,
        marksAwarded: marks,
      };
    });

    const passed = calculatedScore >= exam.passingMarks;

    const submission = await ExamSubmission.create({
      instituteId: instId,
      studentId: sId,
      examId: exId,
      courseId: exam.courseId,
      batchId: exam.batchId,
      answers: evaluatedAnswers,
      totalScore: calculatedScore,
      maxScore: exam.totalMarks,
      passed,
      submittedAt: new Date(),
    });

    return submission;
  }

  async getExamResult(examId: string, studentId: string, instituteId: string) {
    const sId = new Types.ObjectId(studentId);
    const exId = new Types.ObjectId(examId);
    const instId = new Types.ObjectId(instituteId);

    const submission = await ExamSubmission.findOne({
      examId: exId,
      studentId: sId,
      instituteId: instId,
    })
      .populate('examId', 'title totalMarks passingMarks durationMinutes')
      .populate('answers.questionId', 'questionText explanation options marks');

    if (!submission) {
      throw new AppError('No submission found for this exam.', 404);
    }

    return submission;
  }

  /**
   * 10. Attendance History
   */
  async getAttendanceHistory(studentId: string, instituteId: string) {
    const sId = new Types.ObjectId(studentId);
    const instId = new Types.ObjectId(instituteId);

    const enrollments = await Enrollment.find({ studentId: sId, instituteId: instId });
    const batchIds = enrollments.map((e) => e.batchId).filter(Boolean);

    const filter: any = {
      instituteId: instId,
    };
    if (batchIds.length > 0) {
      filter.$or = [
        { batchId: { $in: batchIds } },
        { 'records.studentId': sId },
      ];
    } else {
      filter['records.studentId'] = sId;
    }

    const attendances: any[] = await Attendance.find(filter)
      .sort({ date: -1 })
      .populate('batchId', 'name code');

    let present = 0;
    let absent = 0;
    let late = 0;

    const history: any[] = [];

    for (const att of attendances) {
      const record = att.records.find((r: any) => r.studentId.toString() === sId.toString());
      if (record) {
        if (record.status === AttendanceStatus.PRESENT) present++;
        else if (record.status === AttendanceStatus.ABSENT) absent++;
        else if (record.status === AttendanceStatus.LATE) late++;

        history.push({
          date: att.date,
          batch: att.batchId,
          status: record.status,
          remarks: record.remarks,
        });
      }
    }

    const total = present + absent + late;
    const attendancePercentage = total > 0 ? Math.round(((present + late * 0.5) / total) * 100) : 100;

    // Check if attendance is marked for today
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    let isMarkedToday = false;
    let todayStatus: string | null = null;
    const todayRecord = history.find((h: any) => {
      const d = new Date(h.date);
      d.setUTCHours(0, 0, 0, 0);
      return d.getTime() === today.getTime();
    });

    if (todayRecord) {
      isMarkedToday = true;
      todayStatus = todayRecord.status;
    }

    return {
      summary: {
        totalClasses: total,
        present,
        absent,
        late,
        attendancePercentage,
      },
      today: {
        isMarked: isMarkedToday,
        status: todayStatus,
        date: today,
      },
      history,
    };
  }

  /**
   * 10B. Student Self Attendance Marking / Check-in
   */
  async markAttendance(studentUserId: string, instituteId: string, remarks?: string) {
    const sId = new Types.ObjectId(studentUserId);
    const instId = new Types.ObjectId(instituteId);

    // 1. Verify student exists
    const user = await User.findOne({ _id: sId, instituteId: instId, isDeleted: false });
    if (!user) throw new AppError('Student account not found in this institute.', 404);

    // 2. Resolve Student's Batch
    const enrollments = await Enrollment.find({ studentId: sId, instituteId: instId });
    let batchId = enrollments.find((e) => e.batchId)?.batchId;

    if (!batchId) {
      const studentDoc = user.studentId
        ? await Student.findById(user.studentId)
        : await Student.findOne({ userId: sId, isDeleted: false });
      const admissionClass = studentDoc?.admissionClass || (user.profile as any)?.admissionClass;

      let matchingBatch = null;
      if (admissionClass) {
        matchingBatch = await Batch.findOne({
          instituteId: instId,
          name: new RegExp(admissionClass.trim(), 'i'),
        });
      }

      if (!matchingBatch) {
        matchingBatch = await Batch.findOne({ instituteId: instId }).sort({ createdAt: -1 });
      }

      if (!matchingBatch) {
        matchingBatch = await Batch.create({
          instituteId: instId,
          name: admissionClass || 'General Batch',
          code: 'GEN-01',
          startDate: new Date(),
          endDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
          maxStudents: 500,
        });
      }

      await Enrollment.create({
        instituteId: instId,
        studentId: sId,
        batchId: matchingBatch._id,
        status: EnrollmentStatus.ACTIVE,
        enrolledAt: new Date(),
      });

      batchId = matchingBatch._id;
    }

    // 3. Normalized Date for Today (UTC midnight)
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    // 4. Find or create Attendance ledger for this batch today
    let attendance = await Attendance.findOne({
      instituteId: instId,
      batchId: new Types.ObjectId(batchId),
      date: today,
    });

    if (!attendance) {
      attendance = new Attendance({
        instituteId: instId,
        batchId: new Types.ObjectId(batchId),
        date: today,
        markedBy: sId,
        records: [
          {
            studentId: sId,
            status: AttendanceStatus.PRESENT,
            remarks: remarks || 'Self check-in by student',
          },
        ],
      });
      await attendance.save();
    } else {
      const existingRecordIndex = attendance.records.findIndex(
        (r: any) => r.studentId.toString() === sId.toString()
      );

      if (existingRecordIndex !== -1) {
        const existingStatus = attendance.records[existingRecordIndex].status;
        if (existingStatus === AttendanceStatus.PRESENT) {
          return {
            alreadyMarked: true,
            status: AttendanceStatus.PRESENT,
            message: 'Attendance already marked for today.',
            date: today,
          };
        }
        attendance.records[existingRecordIndex].status = AttendanceStatus.PRESENT;
        attendance.records[existingRecordIndex].remarks = remarks || 'Self check-in by student';
      } else {
        attendance.records.push({
          studentId: sId,
          status: AttendanceStatus.PRESENT,
          remarks: remarks || 'Self check-in by student',
        });
      }
      await attendance.save();
    }

    return {
      alreadyMarked: false,
      status: AttendanceStatus.PRESENT,
      message: 'Attendance marked successfully for today!',
      date: today,
    };
  }

  /**
   * 11. Certificates
   */
  async getCertificates(studentId: string, instituteId: string) {
    return await Certificate.find({
      studentId: new Types.ObjectId(studentId),
      instituteId: new Types.ObjectId(instituteId),
    })
      .sort({ issueDate: -1 })
      .populate('courseId', 'title slug thumbnail');
  }

  /**
   * 12. Payment & Enrollment History
   */
  async getPaymentAndEnrollmentHistory(studentId: string, instituteId: string) {
    const sId = new Types.ObjectId(studentId);
    const instId = new Types.ObjectId(instituteId);

    const [enrollments, payments] = await Promise.all([
      Enrollment.find({ studentId: sId, instituteId: instId })
        .sort({ enrolledAt: -1 })
        .populate('courseId', 'title pricing')
        .populate('batchId', 'name'),
      PaymentTransaction.find({ studentId: sId, instituteId: instId })
        .sort({ createdAt: -1 })
        .populate('courseId', 'title'),
    ]);

    return {
      enrollments,
      payments,
    };
  }

  /**
   * 13. Course Reviews & Ratings
   */
  async createCourseReview(
    courseId: string,
    studentId: string,
    instituteId: string,
    rating: number,
    review: string
  ) {
    await this.verifyEnrollment(studentId, courseId, instituteId);

    return await CourseReview.findOneAndUpdate(
      {
        studentId: new Types.ObjectId(studentId),
        courseId: new Types.ObjectId(courseId),
        instituteId: new Types.ObjectId(instituteId),
      },
      {
        rating,
        review,
      },
      { upsert: true, returnDocument: 'after' }
    );
  }

  async getCourseReviews(courseId: string, instituteId: string) {
    return await CourseReview.find({
      courseId: new Types.ObjectId(courseId),
      instituteId: new Types.ObjectId(instituteId),
    })
      .sort({ createdAt: -1 })
      .populate('studentId', 'firstName lastName avatarUrl');
  }

  /**
   * 14. Discussion Forum & Doubt Solving
   */
  async getDoubtDiscussions(studentId: string, instituteId: string) {
    return await DoubtDiscussion.find({
      studentId: new Types.ObjectId(studentId),
      instituteId: new Types.ObjectId(instituteId),
    })
      .sort({ updatedAt: -1 })
      .populate('courseId', 'title')
      .populate('responses.senderId', 'firstName lastName avatarUrl role');
  }

  async createDoubt(
    studentId: string,
    instituteId: string,
    data: { courseId: string; title: string; description: string }
  ) {
    await this.verifyEnrollment(studentId, data.courseId, instituteId);

    return await DoubtDiscussion.create({
      instituteId: new Types.ObjectId(instituteId),
      studentId: new Types.ObjectId(studentId),
      courseId: new Types.ObjectId(data.courseId),
      question: `${data.title}: ${data.description}`,
      status: 'OPEN',
      responses: [],
    });
  }

  /**
   * 15. Notifications
   */
  async getNotifications(studentId: string, instituteId: string) {
    const sId = new Types.ObjectId(studentId);
    const instId = new Types.ObjectId(instituteId);

    return await Notification.find({
      instituteId: instId,
      $or: [{ userId: sId }, { userId: null }],
    }).sort({ createdAt: -1 });
  }

  /**
   * 16. Profile & Account Settings
   */
  async getProfile(studentId: string) {
    const user = await User.findById(studentId).select('-passwordHash');
    if (!user) throw new AppError('User not found.', 404);
    return user;
  }

  async updateProfile(
    studentId: string,
    data: { firstName?: string; lastName?: string; phone?: string; avatarUrl?: string }
  ) {
    const user = await User.findById(studentId);
    if (!user) throw new AppError('User not found.', 404);

    if (data.firstName) user.firstName = data.firstName;
    if (data.lastName) user.lastName = data.lastName;
    if (data.phone) user.phone = data.phone;
    if (data.avatarUrl) user.avatarUrl = data.avatarUrl;

    await user.save();
    return user;
  }
}

export const studentService = new StudentService();
