import nodemailer, { Transporter } from 'nodemailer';
import { ENV } from '../../config/env.js';

export interface EmailOptions {
  to: string;
  subject: string;
  text?: string;
  html?: string;
}

class EmailService {
  private transporter: Transporter | null = null;
  private isConfigured: boolean = false;

  constructor() {
    this.initTransporter();
  }

  private initTransporter() {
    if (ENV.SMTP_HOST && ENV.SMTP_USER && ENV.SMTP_PASS) {
      try {
        this.transporter = nodemailer.createTransport({
          host: ENV.SMTP_HOST,
          port: ENV.SMTP_PORT,
          secure: ENV.SMTP_PORT === 465,
          auth: {
            user: ENV.SMTP_USER,
            pass: ENV.SMTP_PASS,
          },
        });
        this.isConfigured = true;
        console.log('[EmailService] SMTP transporter configured.');
      } catch (err) {
        console.warn('[EmailService] Failed to initialize SMTP transporter:', err);
        this.isConfigured = false;
      }
    } else {
      console.log('[EmailService] SMTP credentials not provided. Using console logger fallback.');
      this.isConfigured = false;
    }
  }

  async verifyConnection(): Promise<{ success: boolean; message: string }> {
    if (!this.transporter) {
      return { success: false, message: 'Transporter not initialized. Missing SMTP credentials.' };
    }
    try {
      await this.transporter.verify();
      return { success: true, message: 'SMTP server connection verified successfully.' };
    } catch (err: any) {
      return { success: false, message: err.message || 'SMTP verification failed.' };
    }
  }

  async sendEmail(options: EmailOptions): Promise<boolean> {
    const { to, subject, text, html } = options;

    if (this.isConfigured && this.transporter) {
      try {
        await this.transporter.sendMail({
          from: ENV.EMAIL_FROM,
          to,
          subject,
          text: text || '',
          html: html || text || '',
        });
        console.log(`[EmailService] Dispatched email to ${to}: "${subject}"`);
        return true;
      } catch (err) {
        console.error(`[EmailService] Failed to send email to ${to}:`, err);
        return false;
      }
    } else {
      // Graceful fallback for development / unconfigured environments
      console.log(`[EmailService:MOCK_DISPATCH] To: ${to} | Subject: "${subject}" | Content: ${text || html?.substring(0, 100)}...`);
      return true;
    }
  }

  async sendLiveClassReminder(studentEmail: string, studentName: string, classTitle: string, startTime: Date, meetingLink: string) {
    const timeFormatted = new Date(startTime).toLocaleString();
    return this.sendEmail({
      to: studentEmail,
      subject: `Reminder: Live Class "${classTitle}" starts soon!`,
      text: `Hello ${studentName},\n\nYour live class "${classTitle}" is scheduled to begin at ${timeFormatted}.\nJoin using the link: ${meetingLink}\n\nBest regards,\nYour Learning Team`,
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px; color: #1e293b;">
          <h2 style="color: #4f46e5;">Live Class Reminder</h2>
          <p>Hello <strong>${studentName}</strong>,</p>
          <p>Your upcoming live class <strong>"${classTitle}"</strong> is starting soon at <strong>${timeFormatted}</strong>.</p>
          <div style="margin: 25px 0;">
            <a href="${meetingLink}" style="background-color: #4f46e5; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">
              Join Live Class
            </a>
          </div>
          <p style="font-size: 12px; color: #64748b;">Or paste this link in your browser: ${meetingLink}</p>
        </div>
      `,
    });
  }

  async sendAssignmentReminder(studentEmail: string, studentName: string, assignmentTitle: string, dueDate: Date, courseTitle: string) {
    const dateFormatted = new Date(dueDate).toLocaleString();
    return this.sendEmail({
      to: studentEmail,
      subject: `Upcoming Deadline: Assignment "${assignmentTitle}"`,
      text: `Hello ${studentName},\n\nThe assignment "${assignmentTitle}" for course "${courseTitle}" is due on ${dateFormatted}.\nPlease complete and submit your work on time.`,
    });
  }

  async sendExamAlert(studentEmail: string, studentName: string, examTitle: string, startTime: Date, durationMinutes: number) {
    const dateFormatted = new Date(startTime).toLocaleString();
    return this.sendEmail({
      to: studentEmail,
      subject: `Exam Notice: "${examTitle}" is scheduled`,
      text: `Hello ${studentName},\n\nThe exam "${examTitle}" will open on ${dateFormatted} for a duration of ${durationMinutes} minutes.\nEnsure you have a stable internet connection.`,
    });
  }
}

export const emailService = new EmailService();
