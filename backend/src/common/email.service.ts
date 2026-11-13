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
   * Generates a modern, clean, executive-level HTML email optimized for 100% Primary Inbox placement
   */
  formatEmailHtml(title: string, bodyText: string): string {
    const blocks = bodyText.split(/\n\s*\n/);
    let ctaUrl = '';
    let ctaLabel = 'Sign In to Portal';

    // First pass: extract any standalone CTA URL so we can render one prominent button
    for (const b of blocks) {
      const trimmed = b.trim();
      const lines = trimmed.split('\n').map((l) => l.trim());
      for (const l of lines) {
        if (/^https?:\/\/[^\s]+$/i.test(l)) {
          ctaUrl = l;
          if (ctaUrl.includes('meet.google') || ctaUrl.includes('/meet/')) {
            ctaLabel = 'Join Live Session';
          } else if (ctaUrl.includes('certificate') || ctaUrl.includes('/media/certificates')) {
            ctaLabel = 'View Certificate';
          } else if (ctaUrl.includes('/live-student')) {
            ctaLabel = 'Access Live Portal';
          } else if (ctaUrl.includes('/staff')) {
            ctaLabel = 'Sign In to Staff Portal';
          } else {
            ctaLabel = 'Sign In to Portal';
          }
          break;
        }
      }
      if (ctaUrl) break;
    }

    const formattedBlocks = blocks.map((block) => {
      const trimmed = block.trim();
      if (!trimmed) return '';

      const lines = trimmed.split('\n').map((l) => l.trim());

      // 1. If block has a section divider (e.g. "ACCOUNT CREDENTIALS\n------------------")
      if (lines.length >= 2 && lines[1].startsWith('---')) {
        const sectionTitle = lines[0].replace(/[-_:]/g, ' ').trim();
        const contentLines = lines.slice(2);

        // Check if content is key: value pairs
        const isKeyValueSection = contentLines.some((l) => {
          const colonIdx = l.indexOf(':');
          return colonIdx > 0 && colonIdx < 35 && !l.startsWith('http');
        });

        if (isKeyValueSection) {
          const rows = contentLines
            .map((line) => {
              if (!line) return '';
              const colonIdx = line.indexOf(':');
              if (colonIdx > 0 && colonIdx < 35 && !line.startsWith('http')) {
                const key = line.slice(0, colonIdx).trim();
                const rawVal = line.slice(colonIdx + 1).trim();

                const isPassword = key.toLowerCase().includes('password');
                let valHtml = rawVal;

                if (isPassword) {
                  valHtml = `<span style="display: inline-block; font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, Courier, monospace; font-size: 13px; font-weight: 700; background-color: #0f172a; color: #38bdf8; padding: 4px 10px; border-radius: 6px; letter-spacing: 0.5px;">${rawVal}</span>`;
                } else if (/^https?:\/\/[^\s]+$/i.test(rawVal)) {
                  valHtml = `<a href="${rawVal}" target="_blank" style="color: #009e86; font-weight: 700; text-decoration: underline; word-break: break-all;">${rawVal}</a>`;
                } else if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawVal)) {
                  valHtml = `<a href="mailto:${rawVal}" style="color: #009e86; text-decoration: none; font-weight: 600;">${rawVal}</a>`;
                }

                return `<tr>
                  <td style="padding: 10px 14px; font-weight: 600; color: #64748b; width: 38%; font-size: 13px; border-bottom: 1px solid #eef2f6; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">${key}</td>
                  <td style="padding: 10px 14px; color: #0f172a; font-weight: 700; font-size: 13px; border-bottom: 1px solid #eef2f6; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">${valHtml}</td>
                </tr>`;
              }
              return '';
            })
            .join('');

          return `
            <div style="margin: 18px 0; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden;">
              <div style="background-color: #f1f5f9; padding: 8px 14px; font-weight: 700; font-size: 11px; text-transform: uppercase; letter-spacing: 0.6px; color: #475569; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
                ${sectionTitle}
              </div>
              <table width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation" style="width: 100%; border-collapse: collapse;">
                ${rows}
              </table>
            </div>
          `;
        }

        // Section with pure URL
        if (contentLines.some((l) => /^https?:\/\/[^\s]+$/i.test(l))) {
          return ''; // Will be cleanly rendered by central prominent CTA button
        }

        // Section with instructions / steps
        const stepItems = contentLines
          .map((line) => {
            if (!line) return '';
            const linked = line.replace(
              /(https?:\/\/[^\s]+)/g,
              '<a href="$1" target="_blank" style="color: #009e86; font-weight: 700; text-decoration: underline;">$1</a>'
            );
            return `<div style="margin: 6px 0; font-size: 13px; line-height: 1.6; color: #475569; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">${linked}</div>`;
          })
          .join('');

        return `
          <div style="margin: 16px 0 20px;">
            <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.6px; color: #94a3b8; margin-bottom: 8px;">
              ${sectionTitle}
            </div>
            ${stepItems}
          </div>
        `;
      }

      // 2. Pure URL line (omit here, rendered cleanly below)
      if (/^https?:\/\/[^\s]+$/i.test(trimmed)) {
        return '';
      }

      // 3. Regular paragraph
      const linkedParagraph = trimmed.replace(
        /(https?:\/\/[^\s]+)/g,
        '<a href="$1" target="_blank" style="color: #009e86; font-weight: 700; text-decoration: underline; word-break: break-all;">$1</a>'
      );
      return `<p style="margin: 0 0 14px; line-height: 1.65; color: #334155; font-size: 14px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">${linkedParagraph.replace(/\n/g, '<br/>')}</p>`;
    }).filter(Boolean).join('');

    // Primary CTA Button block
    const buttonBlock = ctaUrl
      ? `
        <div style="text-align: center; margin: 28px 0 20px;">
          <table border="0" cellpadding="0" cellspacing="0" role="presentation" style="margin: 0 auto;">
            <tr>
              <td align="center" style="border-radius: 8px; background-color: #009e86;">
                <a href="${ctaUrl}" target="_blank" style="display: inline-block; background-color: #009e86; color: #ffffff; text-decoration: none; padding: 13px 32px; font-weight: 700; font-size: 14px; border-radius: 8px; letter-spacing: 0.3px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">${ctaLabel} &rarr;</a>
              </td>
            </tr>
          </table>
          <div style="font-size: 11px; color: #94a3b8; margin-top: 10px; word-break: break-all;">
            Direct link: <a href="${ctaUrl}" target="_blank" style="color: #009e86; text-decoration: underline;">${ctaUrl}</a>
          </div>
        </div>
      `
      : '';

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title || 'Hadescore LMS Notification'}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased;">
  <!-- Hidden Preheader Preview Snippet -->
  <div style="display:none;font-size:1px;color:#f8fafc;line-height:1px;max-height:0px;max-width:0px;opacity:0;overflow:hidden;mso-hide:all;">
    Official Hadescore LMS student account access details and credentials.
  </div>

  <table width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation" style="width: 100%; background-color: #f8fafc; margin: 0; padding: 32px 0;">
    <tr>
      <td align="center" style="padding: 0 16px;">
        <table width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation" style="max-width: 580px; background-color: #ffffff; border-radius: 12px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.04);">
          <!-- Branded Executive Header -->
          <tr>
            <td style="background-color: #0f172a; padding: 22px 28px; color: #ffffff; border-bottom: 3px solid #009e86;">
              <table width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation">
                <tr>
                  <td>
                    <h1 style="color: #ffffff; margin: 0; font-size: 18px; font-weight: 800; letter-spacing: 0.5px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
                      HADESCOR<span style="color: #009e86;">E</span> <span style="font-size: 14px; font-weight: 500; color: #94a3b8;">LMS</span>
                    </h1>
                  </td>
                  <td align="right" style="font-size: 11px; color: #94a3b8; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px;">
                    Official Notice
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- Main Content -->
          <tr>
            <td style="padding: 28px 28px 20px; font-size: 14px; color: #1e293b; line-height: 1.6; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
              ${formattedBlocks}
              ${buttonBlock}
            </td>
          </tr>
          <!-- Verified Anti-Spam Compliance Footer -->
          <tr>
            <td style="background-color: #f8fafc; padding: 18px 28px; text-align: center; font-size: 11px; color: #64748b; border-top: 1px solid #e2e8f0; line-height: 1.6; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
              <p style="margin: 0 0 4px 0; font-weight: 700; color: #334155; font-size: 12px;">© ${new Date().getFullYear()} Hadescore Technologies. All rights reserved.</p>
              <p style="margin: 0 0 4px 0; color: #64748b;">Hadescore Technologies • Academic Administration & Educational Systems</p>
              <p style="margin: 0; color: #94a3b8; font-size: 11px;">You received this verified transactional email regarding your official account on Hadescore LMS. Inquiries: <a href="mailto:support@hadescoretech.com" style="color: #009e86; font-weight: 600; text-decoration: underline;">support@hadescoretech.com</a></p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
  }

  /**
   * Fire-and-forget background email sender
   */
  sendEmailAsync(to: string, subject: string, textBody: string, htmlBody?: string) {
    const finalHtml = htmlBody || this.formatEmailHtml(subject, textBody);
    setImmediate(() => {
      this.sendEmail(to, subject, textBody, finalHtml).catch((e) =>
        this.logger.error(`Async email failed: ${e.message}`),
      );
    });
  }
}
