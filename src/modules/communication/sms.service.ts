import { ENV } from '../../config/env.js';

export interface SMSOptions {
  to: string;
  message: string;
}

class SMSService {
  private isTwilioConfigured: boolean = false;

  constructor() {
    if (ENV.SMS_PROVIDER === 'TWILIO' && ENV.TWILIO_ACCOUNT_SID && ENV.TWILIO_AUTH_TOKEN && ENV.TWILIO_PHONE_NUMBER) {
      this.isTwilioConfigured = true;
      console.log('[SMSService] Twilio SMS provider configured.');
    } else {
      console.log(`[SMSService] Provider set to ${ENV.SMS_PROVIDER || 'MOCK'}. Real SMS disabled; using console logger.`);
      this.isTwilioConfigured = false;
    }
  }

  async sendSMS(options: SMSOptions): Promise<boolean> {
    const { to, message } = options;

    if (!to) {
      return false;
    }

    if (this.isTwilioConfigured) {
      try {
        // Direct Twilio REST API invocation via native fetch without requiring external heavy SDK
        const auth = Buffer.from(`${ENV.TWILIO_ACCOUNT_SID}:${ENV.TWILIO_AUTH_TOKEN}`).toString('base64');
        const url = `https://api.twilio.com/2010-04-01/Accounts/${ENV.TWILIO_ACCOUNT_SID}/Messages.json`;

        const params = new URLSearchParams();
        params.append('To', to);
        params.append('From', ENV.TWILIO_PHONE_NUMBER);
        params.append('Body', message);

        const res = await fetch(url, {
          method: 'POST',
          headers: {
            Authorization: `Basic ${auth}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: params.toString(),
        });

        if (!res.ok) {
          const errorData = await res.text();
          console.error(`[SMSService] Twilio API error: ${errorData}`);
          return false;
        }

        console.log(`[SMSService] Twilio dispatched SMS to ${to}`);
        return true;
      } catch (err) {
        console.error(`[SMSService] Error dispatching SMS to ${to}:`, err);
        return false;
      }
    } else {
      // Mock / Dev fallback
      console.log(`[SMSService:MOCK_DISPATCH] SMS To: ${to} | Message: "${message}"`);
      return true;
    }
  }

  async sendClassReminderSMS(phone: string, classTitle: string, startTime: Date) {
    const timeStr = new Date(startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return this.sendSMS({
      to: phone,
      message: `[LMS] Reminder: Your live class "${classTitle}" begins at ${timeStr}. Check your dashboard to join.`,
    });
  }

  async sendExamAlertSMS(phone: string, examTitle: string) {
    return this.sendSMS({
      to: phone,
      message: `[LMS] Exam Alert: "${examTitle}" is scheduled today. Please log in to complete your exam.`,
    });
  }
}

export const smsService = new SMSService();
