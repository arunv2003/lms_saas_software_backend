import { Types } from 'mongoose';
import { Course, ICourse } from '../course/Course.model.js';
import { Batch } from '../batch/Batch.model.js';
import { Chapter, Lesson } from '../course/ChapterAndLesson.model.js';
import { LiveClass, LiveClassStatus } from '../liveClass/LiveClass.model.js';
import { Question } from '../exam/Question.model.js';
import { Assignment } from '../assignment/Assignment.model.js';
import {
  AssignmentSubmission,
  DoubtDiscussion,
  SubmissionStatus,
} from '../assignment/AssignmentSubmissionAndDoubt.model.js';
import { Enrollment } from '../enrollment/Enrollment.model.js';
import { Exam } from '../exam/Exam.model.js';
import { Attendance, AttendanceStatus } from '../attendance/Attendance.model.js';
import { Notification, NotificationType } from '../communication/Notification.model.js';
import { UserRole } from '../../constants/roles.js';
import { AppError } from '../../utils/apiResponse.js';
import { paymentService } from '../payment/payment.service.js';

export class TeacherService {
  /**
   * Helper to verify teacher is authorized to access course
   */
  async verifyCourseAuthorization(
    courseId: string,
    teacherId: string,
    instituteId: string,
    role: string
  ): Promise<ICourse> {
    const instId = new Types.ObjectId(instituteId);
    const cId = new Types.ObjectId(courseId);

    const course = await Course.findOne({ _id: cId, instituteId: instId, isDeleted: false });
    if (!course) {
      throw new AppError('Course not found in this institute.', 404);
    }

    if (role === UserRole.SUPER_ADMIN || role === UserRole.INSTITUTE_ADMIN) {
      return course;
    }

    const isAssigned = course.instructorIds.some((id: any) => id.toString() === teacherId);
    if (!isAssigned) {
      throw new AppError('Forbidden: You are not assigned to instruct or modify this course.', 403);
    }

    return course;
  }

  /**
   * 1. Teacher Dashboard Statistics
   */
  async getDashboard(teacherId: string, instituteId: string, role: string) {
    const instId = new Types.ObjectId(instituteId);
    const tId = new Types.ObjectId(teacherId);

    const courseFilter: any = { instituteId: instId, isDeleted: false };
    if (role === UserRole.TEACHER) {
      courseFilter.instructorIds = tId;
    }

    const assignedCourses = await Course.find(courseFilter).select('_id title slug pricing level thumbnail');
    const courseIds = assignedCourses.map((c) => c._id);

    const [
      batchCount,
      pendingGradingCount,
      upcomingLiveCount,
      openDoubtsCount,
      recentSubmissions,
      todayLiveClasses,
    ] = await Promise.all([
      Batch.countDocuments({
        instituteId: instId,
        $or: [{ classTeacherId: tId }, { isDeleted: false }],
      }),
      AssignmentSubmission.countDocuments({
        instituteId: instId,
        status: SubmissionStatus.SUBMITTED,
      }),
      LiveClass.countDocuments({
        instituteId: instId,
        instructorId: tId,
        scheduledStartTime: { $gte: new Date() },
      }),
      DoubtDiscussion.countDocuments({
        instituteId: instId,
        courseId: { $in: courseIds },
        status: 'OPEN',
      }),
      AssignmentSubmission.find({ instituteId: instId, status: SubmissionStatus.SUBMITTED })
        .sort({ submittedAt: -1 })
        .limit(5)
        .populate('studentId', 'firstName lastName email avatarUrl')
        .populate('assignmentId', 'title maxScore'),
      LiveClass.find({
        instituteId: instId,
        instructorId: tId,
        scheduledStartTime: {
          $gte: new Date(new Date().setHours(0, 0, 0, 0)),
          $lte: new Date(new Date().setHours(23, 59, 59, 999)),
        },
      })
        .sort({ scheduledStartTime: 1 })
        .populate('courseId', 'title')
        .populate('batchId', 'name'),
    ]);

    return {
      kpis: {
        assignedCoursesCount: assignedCourses.length,
        batchCount,
        pendingGradingCount,
        upcomingLiveCount,
        openDoubtsCount,
      },
      assignedCourses,
      recentSubmissions,
      todayLiveClasses,
    };
  }

  /**
   * 2. Assigned Courses
   */
  async getAssignedCourses(teacherId: string, instituteId: string, role: string) {
    const filter: any = { instituteId: new Types.ObjectId(instituteId), isDeleted: false };
    if (role === UserRole.TEACHER) {
      filter.instructorIds = new Types.ObjectId(teacherId);
    }
    return await Course.find(filter).sort({ title: 1 }).populate('categoryId', 'name');
  }

  /**
   * 3. Chapters & Curriculum Management
   */
  async getChapters(courseId: string, teacherId: string, instituteId: string, role: string) {
    await this.verifyCourseAuthorization(courseId, teacherId, instituteId, role);
    return await Chapter.find({
      courseId: new Types.ObjectId(courseId),
      instituteId: new Types.ObjectId(instituteId),
    }).sort({ orderIndex: 1 });
  }

  async createChapter(data: any, teacherId: string, instituteId: string, role: string) {
    await this.verifyCourseAuthorization(data.courseId, teacherId, instituteId, role);
    return await Chapter.create({
      ...data,
      instituteId: new Types.ObjectId(instituteId),
      courseId: new Types.ObjectId(data.courseId),
    });
  }

  async updateChapter(chapterId: string, data: any, teacherId: string, instituteId: string, role: string) {
    const chapter = await Chapter.findOne({ _id: chapterId, instituteId: new Types.ObjectId(instituteId) });
    if (!chapter) throw new AppError('Chapter not found.', 404);

    await this.verifyCourseAuthorization(chapter.courseId.toString(), teacherId, instituteId, role);
    Object.assign(chapter, data);
    await chapter.save();
    return chapter;
  }

  async deleteChapter(chapterId: string, teacherId: string, instituteId: string, role: string) {
    const chapter = await Chapter.findOne({ _id: chapterId, instituteId: new Types.ObjectId(instituteId) });
    if (!chapter) throw new AppError('Chapter not found.', 404);

    await this.verifyCourseAuthorization(chapter.courseId.toString(), teacherId, instituteId, role);
    await Lesson.deleteMany({ chapterId: chapter._id });
    await Chapter.findByIdAndDelete(chapter._id);
  }

  /**
   * 4. Lessons & Video / Study Material Management
   */
  async getLessons(chapterId: string, teacherId: string, instituteId: string, role: string) {
    const chapter = await Chapter.findOne({ _id: chapterId, instituteId: new Types.ObjectId(instituteId) });
    if (!chapter) throw new AppError('Chapter not found.', 404);

    await this.verifyCourseAuthorization(chapter.courseId.toString(), teacherId, instituteId, role);
    return await Lesson.find({
      chapterId: new Types.ObjectId(chapterId),
      instituteId: new Types.ObjectId(instituteId),
    }).sort({ orderIndex: 1 });
  }

  async createLesson(data: any, teacherId: string, instituteId: string, role: string) {
    await this.verifyCourseAuthorization(data.courseId, teacherId, instituteId, role);
    return await Lesson.create({
      ...data,
      instituteId: new Types.ObjectId(instituteId),
      courseId: new Types.ObjectId(data.courseId),
      chapterId: new Types.ObjectId(data.chapterId),
    });
  }

  async updateLesson(lessonId: string, data: any, teacherId: string, instituteId: string, role: string) {
    const lesson = await Lesson.findOne({ _id: lessonId, instituteId: new Types.ObjectId(instituteId) });
    if (!lesson) throw new AppError('Lesson not found.', 404);

    await this.verifyCourseAuthorization(lesson.courseId.toString(), teacherId, instituteId, role);
    Object.assign(lesson, data);
    await lesson.save();
    return lesson;
  }

  async deleteLesson(lessonId: string, teacherId: string, instituteId: string, role: string) {
    const lesson = await Lesson.findOne({ _id: lessonId, instituteId: new Types.ObjectId(instituteId) });
    if (!lesson) throw new AppError('Lesson not found.', 404);

    await this.verifyCourseAuthorization(lesson.courseId.toString(), teacherId, instituteId, role);
    await Lesson.findByIdAndDelete(lesson._id);
  }

  /**
   * 5. Assigned Batches
   */
  async getAssignedBatches(teacherId: string, instituteId: string, role: string) {
    const instId = new Types.ObjectId(instituteId);
    const filter: any = { instituteId: instId, isDeleted: false };
    if (role === UserRole.TEACHER) {
      filter.$or = [{ classTeacherId: new Types.ObjectId(teacherId) }, { isDeleted: false }];
    }
    return await Batch.find(filter).sort({ startDate: -1 });
  }

  /**
   * 6. Live Class Scheduling & Meeting Management
   */
  async getLiveClasses(teacherId: string, instituteId: string) {
    return await LiveClass.find({
      instituteId: new Types.ObjectId(instituteId),
      instructorId: new Types.ObjectId(teacherId),
    })
      .sort({ scheduledStartTime: 1 })
      .populate('courseId', 'title')
      .populate('batchId', 'name');
  }

  async scheduleLiveClass(data: any, teacherId: string, instituteId: string) {
    await paymentService.checkInstituteLimits(instituteId, 'LIVE_CLASSES');

    return await LiveClass.create({
      ...data,
      instituteId: new Types.ObjectId(instituteId),
      instructorId: new Types.ObjectId(teacherId),
    });
  }

  async updateLiveClass(classId: string, data: any, teacherId: string, instituteId: string) {
    const liveClass = await LiveClass.findOne({
      _id: classId,
      instructorId: new Types.ObjectId(teacherId),
      instituteId: new Types.ObjectId(instituteId),
    });
    if (!liveClass) throw new AppError('Live class not found or unauthorized.', 404);

    Object.assign(liveClass, data);
    await liveClass.save();
    return liveClass;
  }

  async deleteLiveClass(classId: string, teacherId: string, instituteId: string) {
    const liveClass = await LiveClass.findOneAndDelete({
      _id: classId,
      instructorId: new Types.ObjectId(teacherId),
      instituteId: new Types.ObjectId(instituteId),
    });
    if (!liveClass) throw new AppError('Live class not found or unauthorized.', 404);
  }

  /**
   * 7. Attendance Marking & Management
   */
  async getBatchStudents(batchId: string, instituteId: string) {
    const enrollments = await Enrollment.find({
      batchId: new Types.ObjectId(batchId),
      instituteId: new Types.ObjectId(instituteId),
    }).populate('studentId', 'firstName lastName email rollNumber avatarUrl');

    return enrollments.map((e) => e.studentId).filter(Boolean);
  }

  async getBatchAttendance(batchId: string, dateStr: string, instituteId: string) {
    const targetDate = new Date(dateStr);
    const startOfDay = new Date(targetDate.setHours(0, 0, 0, 0));
    const endOfDay = new Date(targetDate.setHours(23, 59, 59, 999));

    return await Attendance.findOne({
      instituteId: new Types.ObjectId(instituteId),
      batchId: new Types.ObjectId(batchId),
      date: { $gte: startOfDay, $lte: endOfDay },
    }).populate('records.studentId', 'firstName lastName email rollNumber');
  }

  async markAttendance(
    batchId: string,
    dateStr: string,
    records: Array<{ studentId: string; status: AttendanceStatus; remarks?: string }>,
    teacherId: string,
    instituteId: string
  ) {
    const targetDate = new Date(dateStr);
    const startOfDay = new Date(new Date(targetDate).setHours(0, 0, 0, 0));
    const endOfDay = new Date(new Date(targetDate).setHours(23, 59, 59, 999));

    let attendance = await Attendance.findOne({
      instituteId: new Types.ObjectId(instituteId),
      batchId: new Types.ObjectId(batchId),
      date: { $gte: startOfDay, $lte: endOfDay },
    });

    if (attendance) {
      attendance.records = records.map((r) => ({
        studentId: new Types.ObjectId(r.studentId),
        status: r.status,
        remarks: r.remarks || '',
      }));
      attendance.markedBy = new Types.ObjectId(teacherId);
      await attendance.save();
    } else {
      attendance = await Attendance.create({
        instituteId: new Types.ObjectId(instituteId),
        batchId: new Types.ObjectId(batchId),
        date: new Date(dateStr),
        markedBy: new Types.ObjectId(teacherId),
        records: records.map((r) => ({
          studentId: new Types.ObjectId(r.studentId),
          status: r.status,
          remarks: r.remarks || '',
        })),
      });
    }

    return attendance;
  }

  /**
   * 8. Assignments & Student Submissions Evaluation
   */
  async getAssignments(teacherId: string, instituteId: string) {
    return await Assignment.find({
      instituteId: new Types.ObjectId(instituteId),
      isDeleted: false,
    })
      .sort({ dueDate: -1 })
      .populate('courseId', 'title')
      .populate('batchId', 'name');
  }

  async createAssignment(data: any, teacherId: string, instituteId: string) {
    return await Assignment.create({
      ...data,
      instituteId: new Types.ObjectId(instituteId),
      createdBy: new Types.ObjectId(teacherId),
    });
  }

  async deleteAssignment(assignmentId: string, teacherId: string, instituteId: string) {
    const assignment = await Assignment.findOne({
      _id: assignmentId,
      instituteId: new Types.ObjectId(instituteId),
    });
    if (!assignment) throw new AppError('Assignment not found.', 404);
    assignment.isDeleted = true;
    await assignment.save();
  }

  async getAssignmentSubmissions(assignmentId: string, teacherId: string, instituteId: string) {
    return await AssignmentSubmission.find({
      assignmentId: new Types.ObjectId(assignmentId),
      instituteId: new Types.ObjectId(instituteId),
    })
      .sort({ submittedAt: -1 })
      .populate('studentId', 'firstName lastName email avatarUrl');
  }

  async gradeSubmission(
    submissionId: string,
    marksAwarded: number,
    feedback: string,
    teacherId: string,
    instituteId: string
  ) {
    const sub = await AssignmentSubmission.findOne({
      _id: submissionId,
      instituteId: new Types.ObjectId(instituteId),
    });
    if (!sub) throw new AppError('Assignment submission not found.', 404);

    sub.marksAwarded = marksAwarded;
    sub.feedback = feedback || '';
    sub.status = SubmissionStatus.GRADED;
    sub.gradedAt = new Date();
    sub.gradedBy = new Types.ObjectId(teacherId);

    await sub.save();
    return sub;
  }

  /**
   * 9. Question Bank & Quizzes
   */
  async getQuestionBank(teacherId: string, instituteId: string) {
    return await Question.find({
      instituteId: new Types.ObjectId(instituteId),
    })
      .sort({ createdAt: -1 })
      .populate('courseId', 'title');
  }

  async createQuestion(data: any, teacherId: string, instituteId: string) {
    return await Question.create({
      ...data,
      instituteId: new Types.ObjectId(instituteId),
      createdBy: new Types.ObjectId(teacherId),
    });
  }

  async updateQuestion(questionId: string, data: any, teacherId: string, instituteId: string) {
    const question = await Question.findOne({
      _id: questionId,
      instituteId: new Types.ObjectId(instituteId),
    });
    if (!question) throw new AppError('Question not found.', 404);

    Object.assign(question, data);
    await question.save();
    return question;
  }

  async deleteQuestion(questionId: string, teacherId: string, instituteId: string) {
    const question = await Question.findOneAndDelete({
      _id: questionId,
      instituteId: new Types.ObjectId(instituteId),
    });
    if (!question) throw new AppError('Question not found.', 404);
  }

  /**
   * 10. Online Exams & Assessments
   */
  async getExams(teacherId: string, instituteId: string) {
    return await Exam.find({
      instituteId: new Types.ObjectId(instituteId),
      isDeleted: false,
    })
      .sort({ startDateTime: -1 })
      .populate('courseId', 'title')
      .populate('batchId', 'name');
  }

  async createExam(data: any, teacherId: string, instituteId: string) {
    return await Exam.create({
      ...data,
      instituteId: new Types.ObjectId(instituteId),
      createdBy: new Types.ObjectId(teacherId),
    });
  }

  async updateExam(examId: string, data: any, teacherId: string, instituteId: string) {
    const exam = await Exam.findOne({
      _id: examId,
      instituteId: new Types.ObjectId(instituteId),
    });
    if (!exam) throw new AppError('Exam not found.', 404);

    Object.assign(exam, data);
    await exam.save();
    return exam;
  }

  async deleteExam(examId: string, teacherId: string, instituteId: string) {
    const exam = await Exam.findOne({
      _id: examId,
      instituteId: new Types.ObjectId(instituteId),
    });
    if (!exam) throw new AppError('Exam not found.', 404);
    exam.isDeleted = true;
    await exam.save();
  }

  /**
   * 11. Student Progress Tracking
   */
  async getStudentProgress(courseId: string, teacherId: string, instituteId: string, role: string) {
    await this.verifyCourseAuthorization(courseId, teacherId, instituteId, role);

    return await Enrollment.find({
      courseId: new Types.ObjectId(courseId),
      instituteId: new Types.ObjectId(instituteId),
    })
      .sort({ enrolledAt: -1 })
      .populate('studentId', 'firstName lastName email phone avatarUrl')
      .populate('batchId', 'name');
  }

  /**
   * 12. Doubt Discussions & Student Inquiries
   */
  async getDoubtDiscussions(teacherId: string, instituteId: string) {
    return await DoubtDiscussion.find({
      instituteId: new Types.ObjectId(instituteId),
    })
      .sort({ updatedAt: -1 })
      .populate('studentId', 'firstName lastName email')
      .populate('courseId', 'title');
  }

  async replyDoubt(
    doubtId: string,
    message: string,
    markResolved: boolean,
    teacherId: string,
    instituteId: string
  ) {
    const doubt = await DoubtDiscussion.findOne({
      _id: doubtId,
      instituteId: new Types.ObjectId(instituteId),
    });
    if (!doubt) throw new AppError('Doubt inquiry not found.', 404);

    doubt.responses.push({
      senderId: new Types.ObjectId(teacherId),
      senderRole: 'TEACHER',
      message: message.trim(),
      createdAt: new Date(),
    });

    if (markResolved) {
      doubt.status = 'RESOLVED';
    }

    await doubt.save();
    return doubt;
  }

  /**
   * 13. Announcements & Notifications
   */
  async getAnnouncements(instituteId: string) {
    return await Notification.find({
      instituteId: new Types.ObjectId(instituteId),
      type: { $in: [NotificationType.ANNOUNCEMENT, NotificationType.INFO] },
    }).sort({ createdAt: -1 });
  }

  async createAnnouncement(data: { title: string; message: string; type?: NotificationType }, instituteId: string) {
    return await Notification.create({
      instituteId: new Types.ObjectId(instituteId),
      title: data.title,
      message: data.message,
      type: data.type || NotificationType.ANNOUNCEMENT,
    });
  }

  /**
   * 14. Performance Reports
   */
  async getTeacherReports(teacherId: string, instituteId: string) {
    const instId = new Types.ObjectId(instituteId);
    const tId = new Types.ObjectId(teacherId);

    const [exams, totalSubmissions, gradedSubmissions] = await Promise.all([
      Exam.find({ instituteId: instId, createdBy: tId, isDeleted: false }),
      AssignmentSubmission.countDocuments({ instituteId: instId }),
      AssignmentSubmission.countDocuments({ instituteId: instId, status: SubmissionStatus.GRADED }),
    ]);

    const gradingRate = totalSubmissions > 0 ? Math.round((gradedSubmissions / totalSubmissions) * 100) : 100;

    return {
      examsConductedCount: exams.length,
      totalSubmissions,
      gradedSubmissions,
      gradingRate,
    };
  }
}

export const teacherService = new TeacherService();
