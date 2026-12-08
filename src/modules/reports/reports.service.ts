import { Types } from 'mongoose';
import { User } from '../auth/User.model.js';
import { Institute } from '../institute/Institute.model.js';
import { Course } from '../course/Course.model.js';
import { Enrollment, EnrollmentStatus } from '../enrollment/Enrollment.model.js';
import { Attendance, AttendanceStatus } from '../attendance/Attendance.model.js';
import { Assignment } from '../assignment/Assignment.model.js';
import { AssignmentSubmission, SubmissionStatus } from '../assignment/AssignmentSubmissionAndDoubt.model.js';
import { Exam } from '../exam/Exam.model.js';
import { ExamSubmission } from '../exam/ExamSubmission.model.js';
import { PaymentTransaction, PaymentStatus, PaymentType } from '../payment/PaymentTransaction.model.js';
import { UserRole } from '../../constants/roles.js';
import { AccountStatus, InstituteStatus } from '../../constants/status.js';
import { AppError } from '../../utils/apiResponse.js';

export interface ReportFilterOptions {
  courseId?: string;
  startDate?: string;
  endDate?: string;
}

export class ReportsService {
  /**
   * 1. SUPER ADMIN PLATFORM-WIDE ANALYTICS
   */
  async getSuperAdminAnalytics() {
    const [
      instituteStats,
      userStats,
      subscriptionRevenue,
      paymentFailureStats,
      instituteRankings,
    ] = await Promise.all([
      Institute.aggregate([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
          },
        },
      ]),
      User.aggregate([
        { $match: { isDeleted: false } },
        {
          $group: {
            _id: { role: '$role', status: '$status' },
            count: { $sum: 1 },
          },
        },
      ]),
      PaymentTransaction.aggregate([
        {
          $match: {
            type: PaymentType.INSTITUTE_SUBSCRIPTION,
            status: PaymentStatus.SUCCESS,
          },
        },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
            totalAmount: { $sum: '$amount' },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      PaymentTransaction.aggregate([
        {
          $group: {
            _id: '$status',
            totalTransactions: { $sum: 1 },
            volume: { $sum: '$amount' },
          },
        },
      ]),
      Enrollment.aggregate([
        {
          $group: {
            _id: '$instituteId',
            totalStudents: { $addToSet: '$studentId' },
            totalEnrollments: { $sum: 1 },
          },
        },
        {
          $project: {
            instituteId: '$_id',
            studentCount: { $size: '$totalStudents' },
            totalEnrollments: 1,
          },
        },
        { $sort: { totalEnrollments: -1 } },
        { $limit: 10 },
        {
          $lookup: {
            from: 'institutes',
            localField: 'instituteId',
            foreignField: '_id',
            as: 'institute',
          },
        },
        { $unwind: '$institute' },
        {
          $project: {
            instituteId: 1,
            name: '$institute.name',
            subdomain: '$institute.subdomain',
            status: '$institute.status',
            studentCount: 1,
            totalEnrollments: 1,
          },
        },
      ]),
    ]);

    const totalInstitutes = instituteStats.reduce((acc, curr) => acc + curr.count, 0);
    const activeInstitutes = instituteStats.find((s) => s._id === InstituteStatus.ACTIVE)?.count || 0;

    let totalStudents = 0;
    let activeStudents = 0;
    let totalTeachers = 0;

    userStats.forEach((group) => {
      if (group._id.role === UserRole.STUDENT) {
        totalStudents += group.count;
        if (group._id.status === AccountStatus.ACTIVE) activeStudents += group.count;
      }
      if (group._id.role === UserRole.TEACHER) {
        totalTeachers += group.count;
      }
    });

    const totalPlatformRevenue = subscriptionRevenue.reduce((acc, curr) => acc + curr.totalAmount, 0);

    return {
      kpis: {
        totalInstitutes,
        activeInstitutes,
        totalStudents,
        activeStudents,
        totalTeachers,
        totalPlatformRevenue,
      },
      subscriptionRevenue,
      paymentFailureStats,
      instituteRankings,
    };
  }

  /**
   * 2. INSTITUTE ADMIN COMPREHENSIVE REPORTS
   * Strictly scopes every query with `instituteId` for cross-tenant isolation.
   */
  async getInstituteAnalytics(instituteId: string, filters: ReportFilterOptions) {
    const instId = new Types.ObjectId(instituteId);

    // Date range filter helper
    const dateMatch: any = {};
    if (filters.startDate || filters.endDate) {
      dateMatch.createdAt = {};
      if (filters.startDate) dateMatch.createdAt.$gte = new Date(filters.startDate);
      if (filters.endDate) dateMatch.createdAt.$lte = new Date(filters.endDate);
    }

    const courseMatch: any = { instituteId: instId };
    if (filters.courseId) {
      courseMatch.courseId = new Types.ObjectId(filters.courseId);
    }

    const [
      userRoleStats,
      courseStats,
      enrollmentTrend,
      attendanceStats,
      examStats,
      revenueStats,
      teacherPerformance,
    ] = await Promise.all([
      // 1. Total active vs inactive students & teachers
      User.aggregate([
        { $match: { instituteId: instId, isDeleted: false } },
        {
          $group: {
            _id: { role: '$role', status: '$status' },
            count: { $sum: 1 },
          },
        },
      ]),

      // 2. Course counts & completion statistics
      Enrollment.aggregate([
        { $match: { instituteId: instId, ...(filters.courseId ? { courseId: new Types.ObjectId(filters.courseId) } : {}) } },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            avgProgress: { $avg: '$progressPercentage' },
          },
        },
      ]),

      // 3. Course Enrollment Velocity Trend
      Enrollment.aggregate([
        {
          $match: {
            instituteId: instId,
            ...(filters.courseId ? { courseId: new Types.ObjectId(filters.courseId) } : {}),
            ...(filters.startDate || filters.endDate
              ? {
                  enrolledAt: {
                    ...(filters.startDate ? { $gte: new Date(filters.startDate) } : {}),
                    ...(filters.endDate ? { $lte: new Date(filters.endDate) } : {}),
                  },
                }
              : {}),
          },
        },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$enrolledAt' } },
            enrollments: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),

      // 4. Attendance Summary
      Attendance.aggregate([
        {
          $match: {
            instituteId: instId,
            ...(filters.courseId ? { courseId: new Types.ObjectId(filters.courseId) } : {}),
            ...(filters.startDate || filters.endDate
              ? {
                  date: {
                    ...(filters.startDate ? { $gte: new Date(filters.startDate) } : {}),
                    ...(filters.endDate ? { $lte: new Date(filters.endDate) } : {}),
                  },
                }
              : {}),
          },
        },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
          },
        },
      ]),

      // 5. Exam Performance & Pass Rates
      ExamSubmission.aggregate([
        {
          $match: {
            instituteId: instId,
            status: { $in: ['EVALUATED', 'SUBMITTED'] },
          },
        },
        {
          $group: {
            _id: null,
            totalSubmissions: { $sum: 1 },
            avgScore: { $avg: '$score' },
            passedCount: {
              $sum: { $cond: [{ $eq: ['$isPassed', true] }, 1, 0] },
            },
          },
        },
      ]),

      // 6. Course Sales Revenue Trend
      PaymentTransaction.aggregate([
        {
          $match: {
            instituteId: instId,
            type: PaymentType.COURSE_PURCHASE,
            status: PaymentStatus.SUCCESS,
            ...(filters.courseId ? { courseId: new Types.ObjectId(filters.courseId) } : {}),
            ...(filters.startDate || filters.endDate
              ? {
                  createdAt: {
                    ...(filters.startDate ? { $gte: new Date(filters.startDate) } : {}),
                    ...(filters.endDate ? { $lte: new Date(filters.endDate) } : {}),
                  },
                }
              : {}),
          },
        },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
            revenue: { $sum: '$amount' },
            orders: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),

      // 7. Teacher Performance Breakdown
      Course.aggregate([
        { $match: { instituteId: instId, isDeleted: false } },
        { $unwind: '$instructorIds' },
        {
          $lookup: {
            from: 'enrollments',
            localField: '_id',
            foreignField: 'courseId',
            as: 'enrollments',
          },
        },
        {
          $lookup: {
            from: 'users',
            localField: 'instructorIds',
            foreignField: '_id',
            as: 'teacher',
          },
        },
        { $unwind: '$teacher' },
        {
          $group: {
            _id: '$teacher._id',
            name: { $first: { $concat: ['$teacher.firstName', ' ', '$teacher.lastName'] } },
            email: { $first: '$teacher.email' },
            courseCount: { $sum: 1 },
            totalStudents: { $sum: { $size: '$enrollments' } },
          },
        },
        { $sort: { totalStudents: -1 } },
        { $limit: 15 },
      ]),
    ]);

    // Format KPIs
    let totalStudents = 0;
    let activeStudents = 0;
    let totalTeachers = 0;

    userRoleStats.forEach((group: any) => {
      if (group._id.role === UserRole.STUDENT) {
        totalStudents += group.count;
        if (group._id.status === AccountStatus.ACTIVE) activeStudents += group.count;
      } else if (group._id.role === UserRole.TEACHER) {
        totalTeachers += group.count;
      }
    });

    const completedEnrollments = courseStats.find((s: any) => s._id === EnrollmentStatus.COMPLETED)?.count || 0;
    const activeEnrollments = courseStats.find((s: any) => s._id === EnrollmentStatus.ACTIVE)?.count || 0;
    const totalEnrollments = completedEnrollments + activeEnrollments;
    const completionRate = totalEnrollments > 0 ? Math.round((completedEnrollments / totalEnrollments) * 100) : 0;

    const totalRevenue = revenueStats.reduce((sum: number, item: any) => sum + item.revenue, 0);

    const examSummary = examStats[0] || { totalSubmissions: 0, avgScore: 0, passedCount: 0 };
    const examPassRate =
      examSummary.totalSubmissions > 0
        ? Math.round((examSummary.passedCount / examSummary.totalSubmissions) * 100)
        : 0;

    return {
      kpis: {
        totalStudents,
        activeStudents,
        totalTeachers,
        totalEnrollments,
        completionRate,
        totalRevenue,
        examPassRate,
      },
      enrollmentTrend,
      attendanceStats,
      revenueStats,
      teacherPerformance,
    };
  }

  /**
   * 3. TEACHER DASHBOARD REPORTING
   */
  async getTeacherAnalytics(instituteId: string, teacherId: string, filters: ReportFilterOptions) {
    const instId = new Types.ObjectId(instituteId);
    const tId = new Types.ObjectId(teacherId);

    // Find assigned courses
    const assignedCourses = await Course.find({
      instituteId: instId,
      instructorIds: tId,
      isDeleted: false,
    }).select('_id title');

    const courseIds = assignedCourses.map((c) => c._id);

    const [enrollmentCount, attendanceSummary, pendingAssignments, examDistribution] =
      await Promise.all([
        Enrollment.countDocuments({
          instituteId: instId,
          courseId: { $in: courseIds },
          status: EnrollmentStatus.ACTIVE,
        }),
        Attendance.aggregate([
          {
            $match: {
              instituteId: instId,
              courseId: { $in: courseIds },
            },
          },
          {
            $group: {
              _id: '$status',
              count: { $sum: 1 },
            },
          },
        ]),
        AssignmentSubmission.countDocuments({
          instituteId: instId,
          status: SubmissionStatus.SUBMITTED,
        }),
        ExamSubmission.aggregate([
          {
            $match: {
              instituteId: instId,
              status: 'EVALUATED',
            },
          },
          {
            $group: {
              _id: null,
              avgScore: { $avg: '$score' },
              totalGraded: { $sum: 1 },
              passed: { $sum: { $cond: [{ $eq: ['$isPassed', true] }, 1, 0] } },
            },
          },
        ]),
      ]);

    const examRes = examDistribution[0] || { avgScore: 0, totalGraded: 0, passed: 0 };

    return {
      kpis: {
        assignedCoursesCount: assignedCourses.length,
        totalEnrolledStudents: enrollmentCount,
        pendingAssignmentsToGrade: pendingAssignments,
        examAverageScore: Math.round(examRes.avgScore || 0),
        examPassPercentage:
          examRes.totalGraded > 0 ? Math.round((examRes.passed / examRes.totalGraded) * 100) : 0,
      },
      attendanceSummary,
      assignedCourses,
    };
  }

  /**
   * 4. STREAMING CSV EXPORT ENGINE
   */
  async exportReportCSV(
    instituteId: string,
    reportType: string,
    filters: ReportFilterOptions
  ): Promise<string> {
    const instId = new Types.ObjectId(instituteId);

    switch (reportType) {
      case 'students': {
        const students = await User.find({
          instituteId: instId,
          role: UserRole.STUDENT,
          isDeleted: false,
        }).select('firstName lastName email phone status createdAt');

        let csv = 'ID,First Name,Last Name,Email,Phone,Status,Joined Date\n';
        students.forEach((s) => {
          csv += `"${s._id}","${this.cleanCSV(s.firstName)}","${this.cleanCSV(s.lastName)}","${s.email}","${s.phone || ''}","${s.status}","${s.createdAt.toISOString()}"\n`;
        });
        return csv;
      }

      case 'enrollments': {
        const enrollments = await Enrollment.find({
          instituteId: instId,
          ...(filters.courseId ? { courseId: new Types.ObjectId(filters.courseId) } : {}),
        })
          .populate('studentId', 'firstName lastName email')
          .populate('courseId', 'title')
          .sort({ enrolledAt: -1 });

        let csv = 'Enrollment ID,Student Name,Student Email,Course Title,Progress %,Status,Enrolled Date\n';
        enrollments.forEach((e: any) => {
          const sName = e.studentId ? `${e.studentId.firstName} ${e.studentId.lastName}` : 'N/A';
          const sEmail = e.studentId?.email || 'N/A';
          const cTitle = e.courseId?.title || 'N/A';
          csv += `"${e._id}","${this.cleanCSV(sName)}","${sEmail}","${this.cleanCSV(cTitle)}",${e.progressPercentage || 0},"${e.status}","${e.enrolledAt.toISOString()}"\n`;
        });
        return csv;
      }

      case 'exam_results': {
        const submissions = await ExamSubmission.find({
          instituteId: instId,
          ...(filters.courseId ? { courseId: new Types.ObjectId(filters.courseId) } : {}),
        })
          .populate('studentId', 'firstName lastName email')
          .populate('examId', 'title totalMarks passingMarks')
          .sort({ submittedAt: -1 });

        let csv = 'Submission ID,Exam Title,Student Name,Email,Score,Total Marks,Percentage,Passed,Status,Submitted At\n';
        submissions.forEach((sub: any) => {
          const sName = sub.studentId ? `${sub.studentId.firstName} ${sub.studentId.lastName}` : 'N/A';
          const sEmail = sub.studentId?.email || 'N/A';
          const eTitle = sub.examId?.title || 'N/A';
          csv += `"${sub._id}","${this.cleanCSV(eTitle)}","${this.cleanCSV(sName)}","${sEmail}",${sub.score || 0},${sub.examId?.totalMarks || 0},${sub.percentage || 0},"${sub.isPassed ? 'YES' : 'NO'}","${sub.status}","${sub.submittedAt ? sub.submittedAt.toISOString() : ''}"\n`;
        });
        return csv;
      }

      case 'revenue': {
        const transactions = await PaymentTransaction.find({
          instituteId: instId,
          type: PaymentType.COURSE_PURCHASE,
          status: PaymentStatus.SUCCESS,
        })
          .populate('studentId', 'firstName lastName email')
          .populate('courseId', 'title')
          .sort({ createdAt: -1 });

        let csv = 'Invoice Number,Student Name,Student Email,Course,Amount,Currency,Status,Payment Date\n';
        transactions.forEach((tx: any) => {
          const sName = tx.studentId ? `${tx.studentId.firstName} ${tx.studentId.lastName}` : 'N/A';
          const sEmail = tx.studentId?.email || 'N/A';
          const cTitle = tx.courseId?.title || 'N/A';
          csv += `"${tx.invoiceNumber}","${this.cleanCSV(sName)}","${sEmail}","${this.cleanCSV(cTitle)}",${tx.amount},"${tx.currency}","${tx.status}","${tx.createdAt.toISOString()}"\n`;
        });
        return csv;
      }

      case 'attendance': {
        const records = await Attendance.find({
          instituteId: instId,
          ...(filters.courseId ? { courseId: new Types.ObjectId(filters.courseId) } : {}),
        })
          .populate('studentId', 'firstName lastName email')
          .populate('courseId', 'title')
          .sort({ date: -1 })
          .limit(1000);

        let csv = 'Record ID,Date,Course Title,Student Name,Email,Status\n';
        records.forEach((att: any) => {
          const sName = att.studentId ? `${att.studentId.firstName} ${att.studentId.lastName}` : 'N/A';
          const sEmail = att.studentId?.email || 'N/A';
          const cTitle = att.courseId?.title || 'N/A';
          csv += `"${att._id}","${new Date(att.date).toISOString().split('T')[0]}","${this.cleanCSV(cTitle)}","${this.cleanCSV(sName)}","${sEmail}","${att.status}"\n`;
        });
        return csv;
      }

      default:
        throw new AppError(`Unsupported report export type: ${reportType}. Valid types: students, enrollments, exam_results, revenue, attendance.`, 400);
    }
  }

  private cleanCSV(str: string): string {
    if (!str) return '';
    return str.replace(/"/g, '""');
  }
}

export const reportsService = new ReportsService();
