import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import axios from 'axios';
import { randomUUID } from 'crypto';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private transporter: nodemailer.Transporter | null = null;

  constructor() {
    this.initTransporter();
  }

  private initTransporter() {
    const host = process.env.EMAIL_HOST || 'smtp.gmail.com';
    const port = parseInt(process.env.EMAIL_PORT || '465', 10);
    const user = process.env.EMAIL_HOST_USER || 'info@apex.hadescoretech.com';
    const pass = process.env.EMAIL_HOST_PASSWORD || 'esiqfysqpgiumlto';
    const secure = process.env.EMAIL_USE_SSL === 'true' || port === 465;

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      connectionTimeout: 6000,
      greetingTimeout: 6000,
      socketTimeout: 10000,
      auth: {
        user,
        pass,
      },
      tls: {
        rejectUnauthorized: false,
      },
    });
  }

  async sendEmail(
    to: string,
    subject: string,
    textBody: string,
    htmlBody?: string,
    attachments?: Array<{ filename: string; content: Buffer | string; contentType?: string }>,
  ): Promise<boolean> {
    const cleanTo = (to || '').trim().toLowerCase();
    const fromAddress = process.env.EMAIL_HOST_USER || 'info@apex.hadescoretech.com';
    const from = process.env.DEFAULT_FROM_EMAIL || `Hadescore LMS <${fromAddress}>`;
    const resendFrom =
      process.env.RESEND_FROM_EMAIL ||
      process.env.DEFAULT_FROM_EMAIL ||
      `Hadescore LMS <${fromAddress}>`;
    const replyTo = `Hadescore Academic Support <${fromAddress}>`;
    const resendApiKey = process.env.RESEND_API_KEY;
    const preferredProvider = (process.env.EMAIL_PROVIDER || 'smtp').toLowerCase();

    // Helper: Send via Resend API
    const sendViaResend = async (): Promise<boolean> => {
      if (!resendApiKey) return false;
      try {
        const payload: any = {
          from: resendFrom,
          to: [cleanTo],
          subject,
          text: textBody,
        };
        if (htmlBody) payload.html = htmlBody;
        if (attachments && attachments.length > 0) {
          payload.attachments = attachments.map((att) => ({
            filename: att.filename,
            content: Buffer.isBuffer(att.content) ? att.content.toString('base64') : att.content,
          }));
        }

        const res = await axios.post('https://api.resend.com/emails', payload, {
          headers: {
            Authorization: `Bearer ${resendApiKey}`,
            'Content-Type': 'application/json',
          },
          timeout: 10000,
        });

        if (res.data?.id) {
          this.logger.log(`Resend API email delivered successfully to ${cleanTo} (ID: ${res.data.id}): "${subject}"`);
          return true;
        }
        return false;
      } catch (resendErr: any) {
        const errDetails = resendErr.response?.data?.message || resendErr.message;
        this.logger.warn(`Resend API send failed for ${cleanTo}: ${errDetails}`);
        return false;
      }
    };

    // Helper: Send via SMTP
    const sendViaSmtp = async (): Promise<boolean> => {
      if (!this.transporter) {
        this.initTransporter();
      }
      if (!this.transporter) return false;
      try {
        await this.transporter.sendMail({
          from,
          to: cleanTo,
          replyTo,
          envelope: {
            from: fromAddress,
            to: [cleanTo],
          },
          subject,
          text: textBody,
          html: htmlBody,
          attachments,
          headers: {
            'X-Auto-Response-Suppress': 'OOF, AutoReply',
            'Auto-Submitted': 'auto-generated',
          },
        });
        this.logger.log(`SMTP Email successfully delivered to inbox for ${cleanTo}: "${subject}"`);
        return true;
      } catch (smtpErr: any) {
        this.logger.warn(`SMTP send failed for ${cleanTo}: ${smtpErr.message}`);
        return false;
      }
    };

    // 1. If preferred provider is Resend: try Resend first, then fallback to SMTP
    if (preferredProvider === 'resend') {
      const resendSuccess = await sendViaResend();
      if (resendSuccess) return true;

      this.logger.warn(`Attempting SMTP fallback for ${cleanTo}...`);
      return await sendViaSmtp();
    }

    // 2. Default: try SMTP first, then fallback to Resend API
    const smtpSuccess = await sendViaSmtp();
    if (smtpSuccess) return true;

    this.logger.warn(`Attempting Resend API fallback for ${cleanTo}...`);
    return await sendViaResend();
  }

  /**
   * Generates a clean, simple, natural email in plain HTML format
   * Mimics an email manually typed by a real person in Gmail/Outlook
   */
  formatEmailHtml(title: string, bodyText: string): string {
    const rawBlocks = (bodyText || '').split(/\n\s*\n/);

    const formattedParagraphs = rawBlocks
      .map((block) => {
        const trimmed = block.trim();
        if (!trimmed) return '';

        const lines = trimmed.split('\n').map((l) => l.trim()).filter(Boolean);

        // Check if block consists of list items (starting with • or - or number)
        const isListBlock = lines.every((l) => /^([•\-\*]|\d+\.)\s+/.test(l));

        if (isListBlock) {
          const items = lines.map((l) => {
            const cleanItem = l.replace(/^([•\-\*]|\d+\.)\s+/, '').trim();
            const withLinks = cleanItem
              .replace(
                /(https?:\/\/[^\s]+)/g,
                '<a href="$1" target="_blank" style="color: #0052FF; text-decoration: underline;">$1</a>',
              )
              .replace(
                /([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g,
                '<a href="mailto:$1" style="color: #0052FF; text-decoration: underline;">$1</a>',
              );
            return `<li style="margin-bottom: 6px;">${withLinks}</li>`;
          }).join('');

          return `<ul style="margin: 0 0 16px 0; padding-left: 20px; color: #111827; font-size: 14px; line-height: 1.6;">${items}</ul>`;
        }

        // Regular paragraph with line-breaks preserved and clickable links
        const withLinks = lines.map((line) => {
          return line
            .replace(
              /(https?:\/\/[^\s]+)/g,
              '<a href="$1" target="_blank" style="color: #0052FF; text-decoration: underline; word-break: break-all;">$1</a>',
            )
            .replace(
              /([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g,
              '<a href="mailto:$1" style="color: #0052FF; text-decoration: underline;">$1</a>',
            );
        }).join('<br/>');

        return `<p style="margin: 0 0 16px 0; font-size: 14px; line-height: 1.6; color: #111827;">${withLinks}</p>`;
      })
      .filter(Boolean)
      .join('\n');

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title || 'Hadescore LMS'}</title>
</head>
<body style="margin: 0; padding: 24px 20px; background-color: #ffffff; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 14px; line-height: 1.6; color: #111827; -webkit-font-smoothing: antialiased;">
  <div style="max-width: 620px; margin: 0; text-align: left;">
${formattedParagraphs}
  </div>
</body>
</html>`;
  }

  /**
   * Fire-and-forget background email sender
   */
  sendEmailAsync(
    to: string,
    subject: string,
    textBody: string,
    htmlBody?: string,
    attachments?: Array<{ filename: string; content: Buffer | string; contentType?: string }>,
  ) {
    const finalHtml = htmlBody || this.formatEmailHtml(subject, textBody);
    setImmediate(() => {
      this.sendEmail(to, subject, textBody, finalHtml, attachments).catch((e) =>
        this.logger.error(`Async email failed: ${e.message}`),
      );
    });
  }

  sendProjectCompletionEmail(
    to: string,
    studentName: string,
    projectTitle: string,
    certCode: string,
    verifyUrl?: string,
    pdfBuffer?: Buffer,
  ) {
    const subject = `Official Certificate of Project Completion: ${projectTitle}`;
    const textBody = `Hi ${studentName},

Congratulations! Your technical capstone project, "${projectTitle}", has been reviewed and approved by the Hadescore evaluation board.

Project Details:
• Student Name: ${studentName}
• Project: ${projectTitle}

Your official PDF certificate is attached directly to this email for your records and career portfolio. You can also verify it online at: ${verifyUrl || 'https://hadescore.com'}

If you have any questions or need any guidance, feel free to reply to this email or reach us at info@hadescoretech.com.

Best regards,
Hadescore Certification Board`;

    const cleanName = studentName.trim().replace(/[^a-zA-Z0-9_-]/g, '_').replace(/_+/g, '_').toUpperCase() || 'STUDENT';
    const attachments = pdfBuffer
      ? [
          {
            filename: `${cleanName}_Project.pdf`,
            content: pdfBuffer,
            contentType: 'application/pdf',
          },
        ]
      : undefined;

    this.sendEmailAsync(to, subject, textBody, undefined, attachments);
  }

  sendInternshipCompletionEmail(
    to: string,
    studentName: string,
    projectTitle: string,
    certCode: string,
    verifyUrl?: string,
    pdfBuffer?: Buffer,
    startDate?: string,
    endDate?: string,
  ) {
    const subject = `Official Certificate of Internship Completion: ${projectTitle}`;
    const textBody = `Hi ${studentName},

Congratulations! We are pleased to issue your official Certificate of Internship Completion from Hadescore Technologies for successfully completing your training in "${projectTitle}".

Internship Details:
• Intern Name: ${studentName}
• Specialization: ${projectTitle}
${startDate && endDate ? `• Duration: ${startDate} to ${endDate}\n` : ''}
Your official verified PDF certificate is attached directly to this email for your records and career portfolio. You can also verify it online at: ${verifyUrl || 'https://hadescore.com'}

If you have any questions or need any guidance, feel free to reply to this email or reach us at info@hadescoretech.com.

Best regards,
Hadescore Certification Board`;

    const cleanName = studentName.trim().replace(/[^a-zA-Z0-9_-]/g, '_').replace(/_+/g, '_').toUpperCase() || 'STUDENT';
    const attachments = pdfBuffer
      ? [
          {
            filename: `${cleanName}_Internship.pdf`,
            content: pdfBuffer,
            contentType: 'application/pdf',
          },
        ]
      : undefined;

    this.sendEmailAsync(to, subject, textBody, undefined, attachments);
  }

  sendCourseCompletionEmail(
    to: string,
    studentName: string,
    courseTitle: string,
    certCode: string,
    verifyUrl?: string,
    pdfBuffer?: Buffer,
    startDate?: string,
    endDate?: string,
  ) {
    const subject = `Official Certificate of Course Completion: ${courseTitle}`;
    const textBody = `Hi ${studentName},

Congratulations on successfully completing all academic modules, checkpoints, and evaluations for "${courseTitle}"!

Course Details:
• Student Name: ${studentName}
• Course: ${courseTitle}
${startDate && endDate ? `• Duration: ${startDate} to ${endDate}\n` : ''}
Your official PDF certificate is attached directly to this email for your records and career portfolio. You can also verify it online at: ${verifyUrl || 'https://hadescore.com'}

If you have any questions or need any guidance, feel free to reply to this email or reach us at info@hadescoretech.com.

Best regards,
Hadescore Certification Board`;

    const cleanCourseStudentName = studentName.trim().replace(/[^a-zA-Z0-9_-]/g, '_').replace(/_+/g, '_').toUpperCase() || 'STUDENT';
    const attachments = pdfBuffer
      ? [
          {
            filename: `${cleanCourseStudentName}.pdf`,
            content: pdfBuffer,
            contentType: 'application/pdf',
          },
        ]
      : undefined;

    this.sendEmailAsync(to, subject, textBody, undefined, attachments);
  }
}
