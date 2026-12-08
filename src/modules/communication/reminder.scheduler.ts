import { LiveClass, LiveClassStatus } from '../liveClass/LiveClass.model.js';
import { Assignment } from '../assignment/Assignment.model.js';
import { AssignmentSubmission } from '../assignment/AssignmentSubmissionAndDoubt.model.js';
import { Exam, ExamStatus } from '../exam/Exam.model.js';
import { Enrollment, EnrollmentStatus } from '../enrollment/Enrollment.model.js';
import { communicationService } from './communication.service.js';
import { NotificationCategory, NotificationType } from './Notification.model.js';
import { emailService } from './email.service.js';
import { smsService } from './sms.service.js';

class ReminderScheduler {
  private timer: NodeJS.Timeout | null = null;
  private dispatchedReminders = new Set<string>();

  start(intervalMs = 60000) {
    console.log('[ReminderScheduler] Worker started. Polling every minute for class, exam, and assignment alerts.');
    // Run immediately once, then on interval
    this.checkAndDispatchReminders().catch((e) => console.error('[ReminderScheduler] Initial cycle error:', e));

    this.timer = setInterval(() => {
      this.checkAndDispatchReminders().catch((e) => console.error('[ReminderScheduler] Interval cycle error:', e));
    }, intervalMs);
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
      console.log('[ReminderScheduler] Worker stopped.');
    }
  }

  async checkAndDispatchReminders() {
    await Promise.allSettled([
      this.dispatchLiveClassReminders(),
      this.dispatchAssignmentDeadlineReminders(),
      this.dispatchExamReminders(),
    ]);
  }

  /**
   * 1. Alert enrolled students for classes starting within 30 minutes
   */
  private async dispatchLiveClassReminders() {
    const now = new Date();
    const in30Min = new Date(now.getTime() + 30 * 60 * 1000);

    const upcomingClasses = await LiveClass.find({
      status: LiveClassStatus.SCHEDULED,
      scheduledStartTime: { $gte: now, $lte: in30Min },
    }).populate('courseId', 'title');

    for (const cls of upcomingClasses) {
      const reminderKey = `liveclass:30m:${cls._id.toString()}`;
      if (this.dispatchedReminders.has(reminderKey)) continue;

      this.dispatchedReminders.add(reminderKey);

      if (!cls.courseId) continue;

      const enrollments = await Enrollment.find({
        courseId: cls.courseId._id,
        instituteId: cls.instituteId,
        status: EnrollmentStatus.ACTIVE,
      }).populate('studentId', 'firstName lastName email phone notificationPreferences');

      for (const enroll of enrollments) {
        const student = enroll.studentId as any;
        if (!student?._id) continue;

        communicationService.dispatchNotification({
          instituteId: cls.instituteId.toString(),
          userId: student._id.toString(),
          title: `Upcoming Class Reminder: ${cls.title}`,
          message: `Your live class "${cls.title}" will begin at ${new Date(cls.scheduledStartTime).toLocaleTimeString()}. Join link: ${cls.meetingLink}`,
          type: NotificationType.REMINDER,
          category: NotificationCategory.LIVE_CLASS,
          link: cls.meetingLink,
          channels: { inApp: true, email: true, sms: true },
        }).catch(() => {});
      }
    }
  }

  /**
   * 2. Alert students for assignments due in the next 24 hours who haven't submitted yet
   */
  private async dispatchAssignmentDeadlineReminders() {
    const now = new Date();
    const in24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    const pendingAssignments = await Assignment.find({
      dueDate: { $gte: now, $lte: in24Hours },
    }).populate('courseId', 'title');

    for (const assign of pendingAssignments) {
      const reminderKey = `assignment:24h:${assign._id.toString()}`;
      if (this.dispatchedReminders.has(reminderKey)) continue;

      this.dispatchedReminders.add(reminderKey);

      if (!assign.courseId) continue;

      // Find all enrolled students
      const enrollments = await Enrollment.find({
        courseId: (assign.courseId as any)._id || assign.courseId,
        instituteId: assign.instituteId,
        status: EnrollmentStatus.ACTIVE,
      }).populate('studentId', 'firstName lastName email phone notificationPreferences');

      for (const enroll of enrollments) {
        const student = enroll.studentId as any;
        if (!student?._id) continue;

        // Check if student has already submitted
        const hasSubmitted = await AssignmentSubmission.exists({
          assignmentId: assign._id,
          studentId: student._id,
        });

        if (!hasSubmitted) {
          communicationService.dispatchNotification({
            instituteId: assign.instituteId.toString(),
            userId: student._id.toString(),
            title: `Assignment Due Soon: ${assign.title}`,
            message: `Assignment "${assign.title}" is due on ${new Date(assign.dueDate).toLocaleString()}. Please submit your work before the deadline.`,
            type: NotificationType.REMINDER,
            category: NotificationCategory.ASSIGNMENT,
            link: `/student/assignments`,
            channels: { inApp: true, email: true, sms: false },
          }).catch(() => {});
        }
      }
    }
  }

  /**
   * 3. Alert students for upcoming Exams in next 24 hours
   */
  private async dispatchExamReminders() {
    const now = new Date();
    const in24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    const upcomingExams = await Exam.find({
      status: ExamStatus.SCHEDULED,
      startDateTime: { $gte: now, $lte: in24Hours },
    }).populate('courseId', 'title');

    for (const exam of upcomingExams) {
      const reminderKey = `exam:24h:${exam._id.toString()}`;
      if (this.dispatchedReminders.has(reminderKey)) continue;

      this.dispatchedReminders.add(reminderKey);

      if (!exam.courseId) continue;

      const enrollments = await Enrollment.find({
        courseId: (exam.courseId as any)._id || exam.courseId,
        instituteId: exam.instituteId,
        status: EnrollmentStatus.ACTIVE,
      }).populate('studentId', 'firstName lastName email phone notificationPreferences');

      for (const enroll of enrollments) {
        const student = enroll.studentId as any;
        if (!student?._id) continue;

        communicationService.dispatchNotification({
          instituteId: exam.instituteId.toString(),
          userId: student._id.toString(),
          title: `Exam Alert: ${exam.title}`,
          message: `Your exam "${exam.title}" will open at ${new Date(exam.startDateTime).toLocaleString()} for ${exam.durationMinutes} minutes.`,
          type: NotificationType.ALERT,
          category: NotificationCategory.EXAM,
          link: `/student/exams`,
          channels: { inApp: true, email: true, sms: true },
        }).catch(() => {});
      }
    }
  }
}

export const reminderScheduler = new ReminderScheduler();
