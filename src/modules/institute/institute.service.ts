import { Types } from 'mongoose';
import { Institute, type IInstitute } from './Institute.model.js';
import { User, IUser } from '../auth/User.model.js';
import { Teacher } from '../teacher/Teacher.model.js';
import { Student } from '../student/Student.model.js';
import { generateUniqueStudentId, generateUniqueStaffId } from './idGenerator.util.js';
import { Course } from '../course/Course.model.js';
import { Batch } from '../batch/Batch.model.js';
import { Subject } from '../batch/Subject.model.js';
import { Enrollment, EnrollmentStatus } from '../enrollment/Enrollment.model.js';
import { Attendance } from '../attendance/Attendance.model.js';
import { FeeStructure, FeePayment } from '../fee/FeeStructure.model.js';
import { Exam } from '../exam/Exam.model.js';
import { ExamSubmission, SubmissionState } from '../exam/ExamSubmission.model.js';
import { Assignment } from '../assignment/Assignment.model.js';
import { AssignmentSubmission, SubmissionStatus } from '../assignment/AssignmentSubmissionAndDoubt.model.js';
import { Certificate } from '../certificate/Certificate.model.js';
import { Notification } from '../communication/Notification.model.js';
import { UserRole } from '../../constants/roles.js';
import { AppError } from '../../utils/apiResponse.js';
import { hashPassword } from '../../utils/password.js';

// Dedicated services
import { courseService } from '../course/course.service.js';
import { batchService } from '../batch/batch.service.js';
import { attendanceService } from '../attendance/attendance.service.js';
import { enrollmentService } from '../enrollment/enrollment.service.js';
import { feeService } from '../fee/fee.service.js';

export class InstituteService {
  /**
   * 1. Institute Dashboard Overview
   */
  async getDashboardOverview(instituteId: string) {
    const instId = new Types.ObjectId(instituteId);

    const [
      studentCount,
      teacherCount,
      parentCount,
      courseCount,
      batchCount,
      recentEnrollments,
      upcomingExams,
      feeCollectionSummary,
    ] = await Promise.all([
      User.countDocuments({ instituteId: instId, role: UserRole.STUDENT, isDeleted: false }),
      User.countDocuments({ instituteId: instId, role: UserRole.TEACHER, isDeleted: false }),
      User.countDocuments({ instituteId: instId, role: UserRole.PARENT, isDeleted: false }),
      Course.countDocuments({ instituteId: instId, isDeleted: false }),
      Batch.countDocuments({ instituteId: instId, isDeleted: false }),
      Enrollment.find({ instituteId: instId })
        .sort({ enrolledAt: -1 })
        .limit(5)
        .populate('studentId', 'firstName lastName email avatarUrl')
        .populate('courseId', 'title')
        .populate('batchId', 'name'),
      Exam.find({ instituteId: instId, isDeleted: false, startDateTime: { $gte: new Date() } })
        .sort({ startDateTime: 1 })
        .limit(5)
        .populate('courseId', 'title')
        .populate('batchId', 'name'),
      FeePayment.aggregate([
        { $match: { instituteId: instId } },
        { $group: { _id: null, totalCollected: { $sum: '$amountPaid' }, count: { $sum: 1 } } },
      ]),
    ]);

    // Calculate Latest Attendance summary
    const latestAttendance = await Attendance.findOne({ instituteId: instId }).sort({ date: -1 });
    let attendanceRate = 0;
    if (latestAttendance && latestAttendance.records.length > 0) {
      const presentCount = latestAttendance.records.filter((r: any) => r.status === 'PRESENT').length;
      attendanceRate = Math.round((presentCount / latestAttendance.records.length) * 100);
    }

    return {
      kpis: {
        students: studentCount,
        teachers: teacherCount,
        parents: parentCount,
        courses: courseCount,
        batches: batchCount,
        totalFeesCollected: feeCollectionSummary[0]?.totalCollected || 0,
        latestAttendanceRate: attendanceRate,
      },
      recentEnrollments,
      upcomingExams,
      latestAttendanceDate: latestAttendance?.date || null,
    };
  }

  /**
   * 2. Profile and Branding
   */
  async getProfile(instituteId: string) {
    const institute = await Institute.findOne({ _id: instituteId, isDeleted: false });
    if (!institute) throw new AppError('Institute not found.', 404);
    return institute;
  }

  async updateProfile(instituteId: string, data: any) {
    const institute = await Institute.findOneAndUpdate(
      { _id: instituteId, isDeleted: false },
      { $set: data },
      { new: true }
    );
    if (!institute) throw new AppError('Institute not found.', 404);
    return institute;
  }

  /**
   * 3, 4, 5. Teacher, Student, Parent Management
   */
  async getMembers(
    instituteId: string,
    role?: UserRole | UserRole[],
    query: { page?: number; limit?: number; search?: string; status?: string } = {}
  ) {
    const page = Math.max(1, query.page || 1);
    const limit = Math.max(1, Math.min(100, query.limit || 10));
    const skip = (page - 1) * limit;

    const filter: any = {
      instituteId: new Types.ObjectId(instituteId),
      isDeleted: false,
    };

    if (role) {
      filter.role = Array.isArray(role) ? { $in: role } : role;
    }

    if (query.status && query.status !== 'ALL') {
      filter.status = query.status;
    }

    if (query.search) {
      const searchRegex = new RegExp(query.search.trim(), 'i');
      const [matchedStudents, matchedTeachers] = await Promise.all([
        Student.find({
          instituteId: new Types.ObjectId(instituteId),
          $or: [{ studentId: searchRegex }, { rollNumber: searchRegex }],
        }).select('userId'),
        Teacher.find({
          instituteId: new Types.ObjectId(instituteId),
          teacherId: searchRegex,
        }).select('userId'),
      ]);

      const matchingUserIds = [
        ...matchedStudents.map((s) => s.userId),
        ...matchedTeachers.map((t) => t.userId),
      ];

      filter.$or = [
        { firstName: searchRegex },
        { lastName: searchRegex },
        { email: searchRegex },
        { phone: searchRegex },
        { 'profile.subject': searchRegex },
        ...(matchingUserIds.length > 0 ? [{ _id: { $in: matchingUserIds } }] : []),
      ];
    }

    const [rawMembers, total] = await Promise.all([
      User.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('teacherId')
        .populate('studentId'),
      User.countDocuments(filter),
    ]);

    const members = rawMembers.map((m: any) => {
      const doc = m.toObject ? m.toObject() : { ...m };
      if (doc.teacherId && typeof doc.teacherId === 'object') {
        doc.profile = { ...(doc.profile || {}), ...doc.teacherId };
      }
      if (doc.studentId && typeof doc.studentId === 'object') {
        doc.profile = { ...(doc.profile || {}), ...doc.studentId };
      }
      return doc;
    });

    return {
      members,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getStudentDetails(instituteId: string, identifier: string) {
    const instId = new Types.ObjectId(instituteId);
    let user: any = null;

    if (Types.ObjectId.isValid(identifier)) {
      const objId = new Types.ObjectId(identifier);
      user = await User.findOne({ _id: objId, instituteId: instId, isDeleted: false }).populate('studentId');
      if (!user) {
        const st = await Student.findOne({ _id: objId, instituteId: instId, isDeleted: false });
        if (st) {
          user = await User.findOne({ _id: st.userId, instituteId: instId, isDeleted: false }).populate('studentId');
        }
      }
    }

    if (!user) {
      const st = await Student.findOne({
        instituteId: instId,
        $or: [{ studentId: identifier }, { rollNumber: identifier }],
        isDeleted: false,
      });
      if (st) {
        user = await User.findOne({ _id: st.userId, instituteId: instId, isDeleted: false }).populate('studentId');
      }
    }

    if (!user) {
      throw new AppError('Student not found in this institute.', 404);
    }

    const doc = user.toObject ? user.toObject() : { ...user };
    if (doc.studentId && typeof doc.studentId === 'object') {
      doc.profile = { ...(doc.profile || {}), ...doc.studentId };
    }

    // 1. Fetch Enrollments
    const enrollments = await Enrollment.find({
      studentId: user._id,
      instituteId: instId,
    })
      .populate('courseId', 'title code thumbnail')
      .populate('batchId', 'name code startDate endDate')
      .lean();

    const courseIds = enrollments.map((e: any) => e.courseId?._id).filter(Boolean);
    const batchIds = enrollments.map((e: any) => e.batchId?._id).filter(Boolean);

    // 2. Fetch Exams for student's courses & batches
    const examFilter: any = { instituteId: instId, isDeleted: false };
    const orConditions: any[] = [];
    if (courseIds.length > 0) orConditions.push({ courseId: { $in: courseIds } });
    if (batchIds.length > 0) orConditions.push({ batchId: { $in: batchIds } });

    let exams: any[] = [];
    if (orConditions.length > 0) {
      examFilter.$or = orConditions;
      exams = await Exam.find(examFilter)
        .sort({ startDateTime: -1 })
        .populate('courseId', 'title')
        .populate('batchId', 'name')
        .populate('subjectId', 'name code')
        .populate('createdBy', 'firstName lastName role')
        .lean();
    }

    // 3. Fetch Exam Submissions / Results for this student
    const submissions = await ExamSubmission.find({
      studentId: user._id,
      instituteId: instId,
    })
      .populate('gradedBy', 'firstName lastName role')
      .lean();

    const subMap = new Map<string, any>(submissions.map((s: any) => [s.examId.toString(), s]));

    const examResults: any[] = exams.map((ex: any) => {
      const sub = subMap.get(ex._id.toString());
      return {
        _id: ex._id,
        title: ex.title,
        course: ex.courseId,
        batch: ex.batchId,
        subject: ex.subjectId,
        totalMarks: ex.totalMarks,
        passingMarks: ex.passingMarks,
        hasPractical: ex.hasPractical,
        theoryMarks: ex.theoryMarks,
        practicalMarks: ex.practicalMarks,
        startDateTime: ex.startDateTime,
        endDateTime: ex.endDateTime,
        status: ex.status,
        result: sub
          ? {
              submissionId: sub._id,
              theoryScore: sub.theoryScore,
              practicalScore: sub.practicalScore,
              totalScore: sub.totalScore,
              percentage:
                sub.percentage !== undefined
                  ? sub.percentage
                  : ex.totalMarks
                  ? Number(((sub.totalScore / ex.totalMarks) * 100).toFixed(1))
                  : 0,
              passed: sub.passed,
              status: sub.status,
              gradedBy: sub.gradedBy,
              gradedAt: sub.gradedAt,
              remarks: sub.auditTrail?.length ? sub.auditTrail[sub.auditTrail.length - 1].reason || '' : '',
            }
          : null,
      };
    });

    for (const sub of submissions) {
      const alreadyIncluded = examResults.some((er) => er._id.toString() === sub.examId.toString());
      if (!alreadyIncluded) {
        const extraExam = await Exam.findById(sub.examId)
          .populate('courseId', 'title')
          .populate('batchId', 'name')
          .populate('subjectId', 'name code')
          .lean();
        if (extraExam) {
          examResults.push({
            _id: extraExam._id,
            title: extraExam.title,
            course: extraExam.courseId,
            batch: extraExam.batchId,
            subject: extraExam.subjectId,
            totalMarks: extraExam.totalMarks,
            passingMarks: extraExam.passingMarks,
            hasPractical: extraExam.hasPractical,
            theoryMarks: extraExam.theoryMarks,
            practicalMarks: extraExam.practicalMarks,
            startDateTime: extraExam.startDateTime,
            endDateTime: extraExam.endDateTime,
            status: extraExam.status,
            result: {
              submissionId: sub._id,
              theoryScore: sub.theoryScore,
              practicalScore: sub.practicalScore,
              totalScore: sub.totalScore,
              percentage: sub.percentage,
              passed: sub.passed,
              status: sub.status,
              gradedBy: sub.gradedBy,
              gradedAt: sub.gradedAt,
              remarks: sub.auditTrail?.length ? sub.auditTrail[sub.auditTrail.length - 1].reason || '' : '',
            },
          });
        }
      }
    }

    const evaluatedResults = examResults.filter((er) => er.result !== null);
    const passedCount = evaluatedResults.filter((er) => er.result?.passed).length;
    const failedCount = evaluatedResults.filter((er) => er.result && !er.result.passed).length;
    const avgPercentage =
      evaluatedResults.length > 0
        ? Number(
            (
              evaluatedResults.reduce((sum, er) => sum + (er.result?.percentage || 0), 0) /
              evaluatedResults.length
            ).toFixed(1)
          )
        : null;

    let attendanceSummary: any = null;
    try {
      const attReport = await attendanceService.getStudentAttendanceReport(instituteId, {
        studentUserId: user._id.toString(),
      });
      if (attReport?.stats) {
        attendanceSummary = attReport.stats;
      }
    } catch (e) {
      // Ignore attendance report error if not available
    }

    return {
      student: doc,
      enrollments,
      examResults,
      summary: {
        totalExams: examResults.length,
        evaluatedExams: evaluatedResults.length,
        passedCount,
        failedCount,
        averagePercentage: avgPercentage,
      },
      attendanceSummary,
    };
  }

  async updateMember(instituteId: string, memberId: string, data: any) {
    const updateData: any = { ...data };

    if (updateData.email) {
      const cleanEmail = updateData.email.toLowerCase().trim();
      const existingUser = await User.findOne({
        email: cleanEmail,
        instituteId: new Types.ObjectId(instituteId),
        _id: { $ne: new Types.ObjectId(memberId) },
        isDeleted: false,
      });
      if (existingUser) {
        throw new AppError('A user with this email already exists in this institute.', 409);
      }
      updateData.email = cleanEmail;
    }

    if (updateData.password && updateData.password.trim().length >= 6) {
      updateData.passwordHash = await hashPassword(updateData.password.trim());
      updateData.initialPassword = updateData.password.trim();
    }
    delete updateData.password;

    // Handle nested profile fields on User
    const userUpdateFields: any = { ...updateData };
    const p = data.profile || {};
    const gender = data.gender !== undefined ? data.gender : p.gender;
    const dateOfBirth = data.dateOfBirth !== undefined ? data.dateOfBirth : p.dateOfBirth;
    const address = data.address !== undefined ? data.address : p.address;
    const bio = data.bio !== undefined ? data.bio : p.bio;

    if (gender !== undefined) userUpdateFields['profile.gender'] = gender;
    if (dateOfBirth !== undefined) userUpdateFields['profile.dateOfBirth'] = dateOfBirth ? new Date(dateOfBirth) : null;
    if (address !== undefined) userUpdateFields['profile.address'] = address;
    if (bio !== undefined) userUpdateFields['profile.bio'] = bio;

    const user = await User.findOneAndUpdate(
      { _id: memberId, instituteId: new Types.ObjectId(instituteId), isDeleted: false },
      { $set: userUpdateFields },
      { new: true }
    );
    if (!user) throw new AppError('Member not found in this institute.', 404);

    // Sync updates to dedicated Teacher / Student collections if linked
    if (user.role === UserRole.TEACHER || user.teacherId) {
      let teacherIdToUpdate = user.teacherId;
      if (!teacherIdToUpdate) {
        const existingTeacher = await Teacher.findOne({ userId: user._id, isDeleted: false });
        if (existingTeacher) {
          teacherIdToUpdate = existingTeacher._id;
          user.teacherId = existingTeacher._id;
          await user.save();
        } else {
          const teacherIdCode = data.teacherId || (await generateUniqueStaffId(instituteId));
          const newTeacher = await Teacher.create({
            instituteId: user.instituteId,
            userId: user._id,
            teacherId: teacherIdCode,
          });
          teacherIdToUpdate = newTeacher._id;
          user.teacherId = newTeacher._id;
          await user.save();
        }
      }
      const p = data.profile || {};
      await Teacher.findByIdAndUpdate(teacherIdToUpdate, {
        $set: {
          ...(data.subject !== undefined && { subject: data.subject }),
          ...(data.salary !== undefined && { salary: data.salary }),
          ...(data.education !== undefined && { education: data.education }),
          ...(data.qualification !== undefined && { qualification: data.qualification }),
          ...(data.degreeUrl !== undefined && { degreeUrl: data.degreeUrl }),
          ...(data.degreeFileName !== undefined && { degreeFileName: data.degreeFileName }),
          ...(data.education10th !== undefined && { education10th: data.education10th }),
          ...(data.education10thDocUrl !== undefined && { education10thDocUrl: data.education10thDocUrl }),
          ...(data.education12th !== undefined && { education12th: data.education12th }),
          ...(data.education12thDocUrl !== undefined && { education12thDocUrl: data.education12thDocUrl }),
          ...(data.graduation !== undefined && { graduation: data.graduation }),
          ...(data.graduationDocUrl !== undefined && { graduationDocUrl: data.graduationDocUrl }),
          ...(data.postGraduation !== undefined && { postGraduation: data.postGraduation }),
          ...(data.postGraduationDocUrl !== undefined && { postGraduationDocUrl: data.postGraduationDocUrl }),
          ...(data.aadhaarNumber !== undefined && { aadhaarNumber: data.aadhaarNumber }),
          ...(data.aadhaarDocUrl !== undefined && { aadhaarDocUrl: data.aadhaarDocUrl }),
          ...(data.panNumber !== undefined && { panNumber: data.panNumber }),
          ...(data.panDocUrl !== undefined && { panDocUrl: data.panDocUrl }),
          ...(data.bankName !== undefined && { bankName: data.bankName }),
          ...(data.accountNumber !== undefined && { accountNumber: data.accountNumber }),
          ...(data.ifscCode !== undefined && { ifscCode: data.ifscCode }),
          ...(data.accountHolderName !== undefined && { accountHolderName: data.accountHolderName }),
          // Also check nested profile fields if supplied
          ...(p.subject !== undefined && { subject: p.subject }),
          ...(p.salary !== undefined && { salary: p.salary }),
          ...(p.education !== undefined && { education: p.education }),
          ...(p.qualification !== undefined && { qualification: p.qualification }),
          ...(p.degreeUrl !== undefined && { degreeUrl: p.degreeUrl }),
          ...(p.degreeFileName !== undefined && { degreeFileName: p.degreeFileName }),
          ...(p.education10th !== undefined && { education10th: p.education10th }),
          ...(p.education10thDocUrl !== undefined && { education10thDocUrl: p.education10thDocUrl }),
          ...(p.education12th !== undefined && { education12th: p.education12th }),
          ...(p.education12thDocUrl !== undefined && { education12thDocUrl: p.education12thDocUrl }),
          ...(p.graduation !== undefined && { graduation: p.graduation }),
          ...(p.graduationDocUrl !== undefined && { graduationDocUrl: p.graduationDocUrl }),
          ...(p.postGraduation !== undefined && { postGraduation: p.postGraduation }),
          ...(p.postGraduationDocUrl !== undefined && { postGraduationDocUrl: p.postGraduationDocUrl }),
          ...(p.aadhaarNumber !== undefined && { aadhaarNumber: p.aadhaarNumber }),
          ...(p.aadhaarDocUrl !== undefined && { aadhaarDocUrl: p.aadhaarDocUrl }),
          ...(p.panNumber !== undefined && { panNumber: p.panNumber }),
          ...(p.panDocUrl !== undefined && { panDocUrl: p.panDocUrl }),
          ...(p.bankName !== undefined && { bankName: p.bankName }),
          ...(p.accountNumber !== undefined && { accountNumber: p.accountNumber }),
          ...(p.ifscCode !== undefined && { ifscCode: p.ifscCode }),
          ...(p.accountHolderName !== undefined && { accountHolderName: p.accountHolderName }),
        },
      });
    } else if (user.role === UserRole.STUDENT || user.studentId) {
      let studentIdToUpdate = user.studentId;
      if (!studentIdToUpdate) {
        const existingStudent = await Student.findOne({ userId: user._id, isDeleted: false });
        if (existingStudent) {
          studentIdToUpdate = existingStudent._id;
          user.studentId = existingStudent._id;
          await user.save();
        } else {
          const studentIdCode = data.studentId || (await generateUniqueStudentId(instituteId));
          const newStudent = await Student.create({
            instituteId: user.instituteId,
            userId: user._id,
            studentId: studentIdCode,
          });
          studentIdToUpdate = newStudent._id;
          user.studentId = newStudent._id;
          await user.save();
        }
      }

      if (studentIdToUpdate) {
        const p = data.profile || {};
        const studentUpdate: any = {};
        const setIfDefined = (key: string, ...values: any[]) => {
          for (const val of values) {
            if (val !== undefined) {
              studentUpdate[key] = val;
              return;
            }
          }
        };

        setIfDefined('rollNumber', data.rollNumber, p.rollNumber);
        setIfDefined('admissionClass', data.admissionClass, p.admissionClass);
        setIfDefined('degreeProgram', data.degreeProgram, p.degreeProgram);
        setIfDefined('academicStream', data.academicStream, p.academicStream);
        setIfDefined('academicYear', data.academicYear, p.academicYear);

        setIfDefined('education10thMarks', data.education10thMarks, data.education10th, p.education10thMarks, p.education10th);
        setIfDefined('education10thDocUrl', data.education10thDocUrl, p.education10thDocUrl);
        setIfDefined('education12thMarks', data.education12thMarks, data.education12th, p.education12thMarks, p.education12th);
        setIfDefined('education12thDocUrl', data.education12thDocUrl, p.education12thDocUrl);
        setIfDefined('noDuesDocUrl', data.noDuesDocUrl, p.noDuesDocUrl);
        setIfDefined('transferCertificateDocUrl', data.transferCertificateDocUrl, p.transferCertificateDocUrl);

        setIfDefined('aadhaarNumber', data.aadhaarNumber, p.aadhaarNumber);
        setIfDefined('aadhaarDocUrl', data.aadhaarDocUrl, p.aadhaarDocUrl);
        setIfDefined('panNumber', data.panNumber, p.panNumber);
        setIfDefined('panDocUrl', data.panDocUrl, p.panDocUrl);

        setIfDefined('parentName', data.parentName, p.parentName);
        setIfDefined('parentRelation', data.parentRelation, p.parentRelation);
        setIfDefined('parentPhone', data.parentPhone, p.parentPhone);
        setIfDefined('parentEmail', data.parentEmail, p.parentEmail);
        setIfDefined('parentAadhaarNumber', data.parentAadhaarNumber, p.parentAadhaarNumber);
        setIfDefined('parentAadhaarDocUrl', data.parentAadhaarDocUrl, p.parentAadhaarDocUrl);
        setIfDefined('parentPanNumber', data.parentPanNumber, p.parentPanNumber);
        setIfDefined('parentPanDocUrl', data.parentPanDocUrl, p.parentPanDocUrl);

        setIfDefined('bankName', data.bankName, p.bankName);
        setIfDefined('accountHolderName', data.accountHolderName, p.accountHolderName);
        setIfDefined('accountNumber', data.accountNumber, p.accountNumber);
        setIfDefined('ifscCode', data.ifscCode, p.ifscCode);

        if (Object.keys(studentUpdate).length > 0) {
          await Student.findByIdAndUpdate(studentIdToUpdate, { $set: studentUpdate });
        }
      }
    }

    return user;
  }

  async deleteMember(instituteId: string, memberId: string) {
    const user = await User.findOne({
      _id: memberId,
      instituteId: new Types.ObjectId(instituteId),
      isDeleted: false,
    });
    if (!user) throw new AppError('Member not found in this institute.', 404);

    if (user.role === UserRole.INSTITUTE_ADMIN) {
      throw new AppError('Institute Admin account cannot be deleted from member directory.', 403);
    }

    user.isDeleted = true;
    user.deletedAt = new Date();
    await user.save();

    if (user.teacherId) {
      await Teacher.findByIdAndUpdate(user.teacherId, { isDeleted: true });
    }
    if (user.studentId) {
      await Student.findByIdAndUpdate(user.studentId, { isDeleted: true });
    }
  }

  // Delegated Course Methods (for backward compatibility)
  async getCourses(instituteId: string, query?: { search?: string; status?: string }) {
    return courseService.getCourses(instituteId, query);
  }
  async createCourse(instituteId: string, data: any) {
    return courseService.createCourse(instituteId, data);
  }
  async updateCourse(instituteId: string, courseId: string, data: any) {
    return courseService.updateCourse(instituteId, courseId, data);
  }
  async deleteCourse(instituteId: string, courseId: string) {
    return courseService.deleteCourse(instituteId, courseId);
  }

  // Delegated Batch Methods
  async getBatches(instituteId: string) {
    return batchService.getBatches(instituteId);
  }
  async createBatch(instituteId: string, data: any) {
    return batchService.createBatch(instituteId, data);
  }
  async updateBatch(instituteId: string, batchId: string, data: any) {
    return batchService.updateBatch(instituteId, batchId, data);
  }
  async deleteBatch(instituteId: string, batchId: string) {
    return batchService.deleteBatch(instituteId, batchId);
  }

  // Delegated Subject Methods
  async getSubjects(instituteId: string) {
    return batchService.getSubjects(instituteId);
  }
  async createSubject(instituteId: string, data: any) {
    return batchService.createSubject(instituteId, data);
  }
  async updateSubject(instituteId: string, subjectId: string, data: any) {
    return batchService.updateSubject(instituteId, subjectId, data);
  }
  async deleteSubject(instituteId: string, subjectId: string) {
    return batchService.deleteSubject(instituteId, subjectId);
  }

  // Delegated Enrollment Methods
  async getEnrollments(instituteId: string, query?: { batchId?: string; courseId?: string }) {
    return enrollmentService.getEnrollments(instituteId, query);
  }
  async enrollStudent(instituteId: string, data: { studentId: string; courseId?: string; batchId?: string }) {
    return enrollmentService.enrollStudent(instituteId, data);
  }

  // Delegated Attendance Methods
  async getAttendance(instituteId: string, batchId: string, dateStr: string) {
    return attendanceService.getAttendance(instituteId, batchId, dateStr);
  }
  async markAttendance(instituteId: string, adminUserId: string, data: { batchId: string; date: string; records: any[] }) {
    return attendanceService.markAttendance(instituteId, adminUserId, data);
  }
  async getStudentAttendanceReport(instituteId: string, params: any) {
    return attendanceService.getStudentAttendanceReport(instituteId, params);
  }
  async getStaffAttendance(instituteId: string, dateStr: string) {
    return attendanceService.getStaffAttendance(instituteId, dateStr);
  }
  async markStaffAttendance(instituteId: string, adminUserId: string, data: any) {
    return attendanceService.markStaffAttendance(instituteId, adminUserId, data);
  }
  async getStaffAttendanceReport(instituteId: string, params: any) {
    return attendanceService.getStaffAttendanceReport(instituteId, params);
  }

  // Delegated Exam Methods
  async getExams(instituteId: string) {
    const instId = new Types.ObjectId(instituteId);
    const exams = await Exam.find({ instituteId: instId, isDeleted: false })
      .sort({ startDateTime: -1 })
      .populate('courseId', 'title')
      .populate('batchId', 'name code')
      .populate('subjectId', 'name code department')
      .populate('createdBy', 'firstName lastName email role')
      .lean();

    const examIds = exams.map((e) => e._id);
    const submissions = await ExamSubmission.find({
      instituteId: instId,
      examId: { $in: examIds },
    })
      .populate('gradedBy', 'firstName lastName email role')
      .lean();

    const statsMap = new Map<string, any>();
    for (const sub of submissions) {
      const eid = sub.examId.toString();
      if (!statsMap.has(eid)) {
        statsMap.set(eid, {
          totalEvaluated: 0,
          passedCount: 0,
          failedCount: 0,
          totalPercentage: 0,
          lastGradedBy: null,
          lastGradedAt: null,
        });
      }
      const st = statsMap.get(eid);
      st.totalEvaluated++;
      if (sub.passed) st.passedCount++;
      else st.failedCount++;
      st.totalPercentage += sub.percentage || 0;

      if (
        sub.gradedBy &&
        (!st.lastGradedAt || (sub.gradedAt && new Date(sub.gradedAt) > new Date(st.lastGradedAt)))
      ) {
        st.lastGradedBy = sub.gradedBy;
        st.lastGradedAt = sub.gradedAt;
      }
    }

    return exams.map((e: any) => {
      const st = statsMap.get(e._id.toString()) || {
        totalEvaluated: 0,
        passedCount: 0,
        failedCount: 0,
        totalPercentage: 0,
        lastGradedBy: null,
        lastGradedAt: null,
      };
      const avgPercentage =
        st.totalEvaluated > 0 ? Number((st.totalPercentage / st.totalEvaluated).toFixed(1)) : null;

      return {
        ...e,
        stats: {
          totalEvaluated: st.totalEvaluated,
          passedCount: st.passedCount,
          failedCount: st.failedCount,
          averagePercentage: avgPercentage,
          lastGradedBy: st.lastGradedBy,
          lastGradedAt: st.lastGradedAt,
        },
      };
    });
  }
  async createExam(instituteId: string, adminUserId: string, data: any) {
    const hasPractical = Boolean(data.hasPractical);
    const totalMarks = Number(data.totalMarks) || 100;
    const practicalMarks = hasPractical ? (Number(data.practicalMarks) || 0) : 0;
    const theoryMarks = hasPractical ? (Number(data.theoryMarks) || (totalMarks - practicalMarks)) : totalMarks;

    return await Exam.create({
      ...data,
      hasPractical,
      theoryMarks,
      practicalMarks,
      totalMarks,
      instituteId: new Types.ObjectId(instituteId),
      createdBy: new Types.ObjectId(adminUserId),
    });
  }
  async deleteExam(instituteId: string, examId: string) {
    const exam = await Exam.findOneAndUpdate(
      { _id: examId, instituteId: new Types.ObjectId(instituteId), isDeleted: false },
      { $set: { isDeleted: true } }
    );
    if (!exam) throw new AppError('Exam not found.', 404);
  }

  async getExamMarks(instituteId: string, examId: string) {
    const instId = new Types.ObjectId(instituteId);
    const exam = await Exam.findOne({ _id: examId, instituteId: instId, isDeleted: false })
      .populate('courseId', 'title')
      .populate('batchId', 'name code')
      .populate('subjectId', 'name code department')
      .populate('createdBy', 'firstName lastName email role');
    if (!exam) throw new AppError('Exam not found.', 404);

    let studentUserIds: Types.ObjectId[] = [];
    if (exam.batchId) {
      const enrollments = await Enrollment.find({
        instituteId: instId,
        batchId: exam.batchId,
        status: EnrollmentStatus.ACTIVE,
      });
      studentUserIds = enrollments.map((e) => e.studentId);
    } else if (exam.courseId) {
      const enrollments = await Enrollment.find({
        instituteId: instId,
        courseId: exam.courseId,
        status: EnrollmentStatus.ACTIVE,
      });
      studentUserIds = enrollments.map((e) => e.studentId);
    }

    const studentFilter: any = {
      instituteId: instId,
      role: UserRole.STUDENT,
      isDeleted: false,
    };
    if (studentUserIds.length > 0) {
      studentFilter._id = { $in: studentUserIds };
    }

    const students = await User.find(studentFilter)
      .sort({ firstName: 1, lastName: 1 })
      .populate('studentId')
      .select('firstName lastName email avatarUrl studentId');

    const submissions = await ExamSubmission.find({
      instituteId: instId,
      examId: new Types.ObjectId(examId),
    }).populate('gradedBy', 'firstName lastName email role');

    const subMap = new Map<string, any>();
    submissions.forEach((s) => {
      subMap.set(s.studentId.toString(), s);
    });

    const hasPractical = Boolean(exam.hasPractical);
    const totalMarks = exam.totalMarks || 100;
    const practicalMarks = hasPractical ? (exam.practicalMarks || 0) : 0;
    const theoryMarks = hasPractical ? (exam.theoryMarks || (totalMarks - practicalMarks)) : totalMarks;

    const studentMarks = students.map((student: any) => {
      const sub = subMap.get(student._id.toString());
      const studentProfile = student.studentId && typeof student.studentId === 'object' ? student.studentId : null;
      const grader = sub?.gradedBy && typeof sub.gradedBy === 'object' ? sub.gradedBy : null;

      return {
        studentId: student._id,
        name: `${student.firstName} ${student.lastName}`.trim(),
        email: student.email,
        rollNumber: studentProfile?.rollNumber || studentProfile?.studentId || '-',
        hasPractical,
        theoryMarks,
        practicalMarks,
        totalMarks,
        passingMarks: exam.passingMarks,
        theoryScore: sub?.theoryScore !== undefined && sub?.theoryScore !== null ? sub.theoryScore : (sub ? sub.totalScore : null),
        practicalScore: sub?.practicalScore !== undefined && sub?.practicalScore !== null ? sub.practicalScore : null,
        marksObtained: sub ? sub.totalScore : null,
        percentage: sub ? sub.percentage : null,
        passed: sub ? sub.passed : null,
        isAbsent: sub ? (sub.auditTrail?.some((a: any) => a.reason?.includes('Absent')) || false) : false,
        remarks: sub?.auditTrail?.length ? sub.auditTrail[sub.auditTrail.length - 1].reason || '' : '',
        status: sub ? sub.status : 'NOT_EVALUATED',
        submissionId: sub ? sub._id : null,
        gradedBy: grader ? {
          _id: grader._id,
          name: `${grader.firstName} ${grader.lastName}`.trim(),
          email: grader.email,
          role: grader.role,
        } : null,
        gradedAt: sub?.gradedAt || null,
      };
    });

    return {
      exam,
      students: studentMarks,
    };
  }

  async uploadExamMarks(
    instituteId: string,
    examId: string,
    adminUserId: string,
    marksData: Array<{
      studentId: string;
      theoryScore?: number;
      practicalScore?: number;
      marksObtained?: number;
      isAbsent?: boolean;
      remarks?: string;
    }>
  ) {
    const instId = new Types.ObjectId(instituteId);
    const exam = await Exam.findOne({ _id: examId, instituteId: instId, isDeleted: false });
    if (!exam) throw new AppError('Exam not found.', 404);

    const hasPractical = Boolean(exam.hasPractical);
    const totalMarks = exam.totalMarks || 100;
    const maxPractical = hasPractical ? (exam.practicalMarks || 0) : 0;
    const maxTheory = hasPractical ? (exam.theoryMarks || (totalMarks - maxPractical)) : totalMarks;

    const results = [];
    for (const item of marksData) {
      if (!item.studentId) continue;
      const isAbsent = Boolean(item.isAbsent);

      let theoryScore = 0;
      let practicalScore = 0;
      let totalScore = 0;

      if (!isAbsent) {
        if (hasPractical) {
          theoryScore = Math.max(0, Math.min(Number(item.theoryScore ?? item.marksObtained) || 0, maxTheory));
          practicalScore = Math.max(0, Math.min(Number(item.practicalScore) || 0, maxPractical));
          totalScore = Math.min(theoryScore + practicalScore, totalMarks);
        } else {
          theoryScore = Math.max(0, Math.min(Number(item.theoryScore ?? item.marksObtained) || 0, totalMarks));
          practicalScore = 0;
          totalScore = theoryScore;
        }
      }

      const percentage = Number(((totalScore / totalMarks) * 100).toFixed(2));
      const passed = !isAbsent && totalScore >= exam.passingMarks;

      const submission = await ExamSubmission.findOneAndUpdate(
        {
          instituteId: instId,
          examId: new Types.ObjectId(examId),
          studentId: new Types.ObjectId(item.studentId),
          attemptNumber: 1,
        },
        {
          $set: {
            courseId: exam.courseId,
            batchId: exam.batchId,
            subjectId: exam.subjectId,
            theoryScore,
            practicalScore,
            totalScore,
            maxScore: totalMarks,
            percentage,
            passed,
            status: SubmissionState.EVALUATED,
            isResultsReleased: true,
            submittedAt: new Date(),
            gradedAt: new Date(),
            gradedBy: new Types.ObjectId(adminUserId),
          },
          $push: {
            auditTrail: {
              action: 'MANUAL_MARKS_ENTRY',
              performedBy: new Types.ObjectId(adminUserId),
              previousScore: 0,
              newScore: totalScore,
              reason: item.remarks || (isAbsent ? 'Student marked Absent' : `Marks Entry (Theory: ${theoryScore}, Practical: ${practicalScore})`),
              timestamp: new Date(),
            },
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
      results.push(submission);
    }
    return results;
  }

  // Delegated Assignment Methods
  async getAssignments(instituteId: string) {
    return await Assignment.find({ instituteId: new Types.ObjectId(instituteId), isDeleted: false })
      .sort({ dueDate: 1 })
      .populate('courseId', 'title')
      .populate('batchId', 'name');
  }
  async createAssignment(instituteId: string, adminUserId: string, data: any) {
    return await Assignment.create({
      ...data,
      instituteId: new Types.ObjectId(instituteId),
      createdBy: new Types.ObjectId(adminUserId),
    });
  }
  async deleteAssignment(instituteId: string, assignmentId: string) {
    const task = await Assignment.findOneAndUpdate(
      { _id: assignmentId, instituteId: new Types.ObjectId(instituteId), isDeleted: false },
      { $set: { isDeleted: true } }
    );
    if (!task) throw new AppError('Assignment not found.', 404);
  }

  async getAssignmentMarks(instituteId: string, assignmentId: string) {
    const instId = new Types.ObjectId(instituteId);
    const assignment = await Assignment.findOne({ _id: assignmentId, instituteId: instId, isDeleted: false })
      .populate('courseId', 'title')
      .populate('batchId', 'name code');
    if (!assignment) throw new AppError('Assignment not found.', 404);

    let studentUserIds: Types.ObjectId[] = [];
    if (assignment.batchId) {
      const enrollments = await Enrollment.find({
        instituteId: instId,
        batchId: assignment.batchId,
        status: EnrollmentStatus.ACTIVE,
      });
      studentUserIds = enrollments.map((e) => e.studentId);
    } else if (assignment.courseId) {
      const enrollments = await Enrollment.find({
        instituteId: instId,
        courseId: assignment.courseId,
        status: EnrollmentStatus.ACTIVE,
      });
      studentUserIds = enrollments.map((e) => e.studentId);
    }

    const studentFilter: any = {
      instituteId: instId,
      role: UserRole.STUDENT,
      isDeleted: false,
    };
    if (studentUserIds.length > 0) {
      studentFilter._id = { $in: studentUserIds };
    }

    const students = await User.find(studentFilter)
      .sort({ firstName: 1, lastName: 1 })
      .populate('studentId')
      .select('firstName lastName email avatarUrl studentId');

    const submissions = await AssignmentSubmission.find({
      instituteId: instId,
      assignmentId: new Types.ObjectId(assignmentId),
    });

    const subMap = new Map<string, any>();
    submissions.forEach((s) => {
      subMap.set(s.studentId.toString(), s);
    });

    const studentMarks = students.map((student: any) => {
      const sub = subMap.get(student._id.toString());
      const studentProfile = student.studentId && typeof student.studentId === 'object' ? student.studentId : null;
      return {
        studentId: student._id,
        name: `${student.firstName} ${student.lastName}`.trim(),
        email: student.email,
        rollNumber: studentProfile?.rollNumber || studentProfile?.studentId || '-',
        marksAwarded: sub?.marksAwarded ?? null,
        maxScore: assignment.maxScore,
        feedback: sub?.feedback || '',
        status: sub ? sub.status : 'PENDING',
        submittedAt: sub?.submittedAt || null,
        submissionText: sub?.submissionText || '',
        fileUrls: sub?.fileUrls || [],
        submissionId: sub ? sub._id : null,
      };
    });

    return {
      assignment,
      students: studentMarks,
    };
  }

  async uploadAssignmentMarks(
    instituteId: string,
    assignmentId: string,
    adminUserId: string,
    marksData: Array<{ studentId: string; marksAwarded: number; feedback?: string; status?: string }>
  ) {
    const instId = new Types.ObjectId(instituteId);
    const assignment = await Assignment.findOne({ _id: assignmentId, instituteId: instId, isDeleted: false });
    if (!assignment) throw new AppError('Assignment not found.', 404);

    const results = [];
    for (const item of marksData) {
      if (!item.studentId) continue;
      const marksAwarded = Math.max(0, Math.min(Number(item.marksAwarded) || 0, assignment.maxScore));
      const submission = await AssignmentSubmission.findOneAndUpdate(
        {
          instituteId: instId,
          assignmentId: new Types.ObjectId(assignmentId),
          studentId: new Types.ObjectId(item.studentId),
        },
        {
          $set: {
            marksAwarded,
            feedback: item.feedback || '',
            status: SubmissionStatus.GRADED,
            gradedAt: new Date(),
            gradedBy: new Types.ObjectId(adminUserId),
            submittedAt: new Date(),
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
      results.push(submission);
    }
    return results;
  }

  // Delegated Certificate Methods
  async getCertificates(instituteId: string) {
    return await Certificate.find({ instituteId: new Types.ObjectId(instituteId) })
      .sort({ issueDate: -1 })
      .populate('studentId', 'firstName lastName email')
      .populate('courseId', 'title');
  }
  async issueCertificate(instituteId: string, data: { studentId: string; courseId: string; pdfUrl?: string }) {
    const certNum = `CERT-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
    return await Certificate.create({
      instituteId: new Types.ObjectId(instituteId),
      studentId: new Types.ObjectId(data.studentId),
      courseId: new Types.ObjectId(data.courseId),
      certificateNumber: certNum,
      verificationUrl: `/verify-certificate/${certNum}`,
      pdfUrl: data.pdfUrl || '',
      issueDate: new Date(),
    });
  }

  // Delegated Fee Methods
  async getFeeStructures(instituteId: string) {
    return feeService.getFeeStructures(instituteId);
  }
  async createFeeStructure(instituteId: string, data: any) {
    return feeService.createFeeStructure(instituteId, data);
  }
  async getFeePayments(instituteId: string) {
    return feeService.getFeePayments(instituteId);
  }
  async recordFeePayment(instituteId: string, data: { studentId: string; feeStructureId: string; amountPaid: number; paymentMethod?: string }) {
    return feeService.recordFeePayment(instituteId, data);
  }

  /**
   * Reports and Analytics
   */
  async getInstituteAnalytics(instituteId: string) {
    const instId = new Types.ObjectId(instituteId);

    const [enrollmentTrend, feeMonthly] = await Promise.all([
      Enrollment.aggregate([
        { $match: { instituteId: instId } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$enrolledAt' } },
            enrollments: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      FeePayment.aggregate([
        { $match: { instituteId: instId } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$paymentDate' } },
            totalAmount: { $sum: '$amountPaid' },
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ]);

    return { enrollmentTrend, feeMonthly };
  }

  /**
   * Notifications and Announcements
   */
  async getNotifications(instituteId: string) {
    return await Notification.find({ instituteId: new Types.ObjectId(instituteId) })
      .sort({ createdAt: -1 })
      .limit(30);
  }

  async createAnnouncement(instituteId: string, data: any) {
    return await Notification.create({
      ...data,
      instituteId: new Types.ObjectId(instituteId),
    });
  }

  /**
   * CSV Export of Students
   */
  async exportStudentsCSV(instituteId: string): Promise<string> {
    const students = await User.find({
      instituteId: new Types.ObjectId(instituteId),
      role: UserRole.STUDENT,
      isDeleted: false,
    }).sort({ firstName: 1 });

    const headers = ['First Name', 'Last Name', 'Email', 'Phone', 'Status', 'Registered Date'];
    const rows = students.map((s) => [
      `"${s.firstName}"`,
      `"${s.lastName}"`,
      `"${s.email}"`,
      `"${s.phone || ''}"`,
      `"${s.status}"`,
      `"${s.createdAt.toISOString()}"`,
    ]);

    return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  }
}

export const instituteService = new InstituteService();
export { Institute };
export type { IInstitute };
