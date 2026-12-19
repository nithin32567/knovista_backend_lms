import axios from 'axios';
import nodemailer from 'nodemailer';
import { env } from '../../../../config/env';
import { logger } from '../../../../config/logger';
import { AppError } from '../../../../shared/errors/AppError';
import {
  ICertificateMailer,
  ICertificateWhatsappNotifier,
  SendCertificateEmailParams,
  SendCertificateWhatsappParams,
} from '../../application/ports/ICertificateMailer';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatEmailDate(date: Date): string {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const day = String(date.getDate()).padStart(2, '0');
  const month = months[date.getMonth()] ?? 'Jan';
  return `${day} ${month} ${date.getFullYear()}`;
}

function buildCertificateEmailHtml(params: SendCertificateEmailParams): string {
  const firstName = escapeHtml(params.studentFirstName || 'Student');
  const lastName = escapeHtml(params.studentLastName || '');
  const issuedOn = escapeHtml(formatEmailDate(new Date()));
  const customMessageHtml = params.customMessage
    ? `<div style="background:#f8f9fa;border-left:4px solid #667eea;padding:15px 20px;margin:25px 0;border-radius:4px;">${escapeHtml(params.customMessage).replace(/\n/g, '<br>')}</div>`
    : '';
  const typeRow = params.certificateTypeName
    ? `<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #e0e0e0;"><span style="font-weight:600;color:#666;">Certificate Type:</span><span style="color:#333;">${escapeHtml(params.certificateTypeName)}</span></div>`
    : '';
  const startRow = params.startDate
    ? `<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #e0e0e0;"><span style="font-weight:600;color:#666;">Start Date:</span><span style="color:#333;">${escapeHtml(formatEmailDate(params.startDate))}</span></div>`
    : '';
  const endRow = params.endDate
    ? `<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #e0e0e0;"><span style="font-weight:600;color:#666;">End Date:</span><span style="color:#333;">${escapeHtml(formatEmailDate(params.endDate))}</span></div>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="font-family:Arial,sans-serif;line-height:1.6;color:#333;margin:0;padding:0;background-color:#f4f4f4;">
  <div style="max-width:600px;margin:20px auto;background:#ffffff;border-radius:8px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.1);">
    <div style="background:linear-gradient(135deg,#667eea 0%,#764ba2 100%);padding:30px;text-align:center;">
      <h1 style="color:#ffffff;margin:0;font-size:24px;font-weight:600;">Certificate Issued</h1>
    </div>
    <div style="padding:40px 30px;">
      <div style="font-size:18px;color:#667eea;margin-bottom:20px;font-weight:600;">Dear ${firstName} ${lastName},</div>
      <div style="font-size:15px;line-height:1.8;color:#555;margin-bottom:25px;">
        Congratulations!<br><br>
        We are pleased to inform you that your certificate has been successfully generated and is now ready for download.
        This certificate acknowledges your completion and achievements during your tenure with us.
      </div>
      ${customMessageHtml}
      <div style="background:#f8f9fa;padding:20px;border-radius:6px;margin:25px 0;">
        <h3 style="color:#667eea;margin-top:0;margin-bottom:15px;font-size:16px;">Certificate Details</h3>
        <div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #e0e0e0;"><span style="font-weight:600;color:#666;">Certificate ID:</span><span style="color:#333;">#${params.certificateId}</span></div>
        ${typeRow}
        ${startRow}
        ${endRow}
        <div style="display:flex;justify-content:space-between;padding:8px 0;"><span style="font-weight:600;color:#666;">Issued On:</span><span style="color:#333;">${issuedOn}</span></div>
      </div>
      <div style="background:#fff3cd;border:1px solid #ffc107;padding:15px;border-radius:5px;margin:20px 0;">
        <strong>Certificate Attached</strong><br>
        Your certificate is attached to this email as a PDF file. Please download and save it for your records.
      </div>
      <div style="font-size:15px;line-height:1.8;color:#555;">We wish you all the best in your future endeavors. Keep learning and growing!</div>
    </div>
    <div style="background:#f8f9fa;padding:25px 30px;text-align:center;font-size:13px;color:#666;">
      <p><strong>Knovista Technologies Pvt. Ltd.</strong></p>
      <p>DD Milestone, 3rd Floor, Kadavanthra Junction, Kochi - 682020</p>
      <p style="font-size:11px;color:#999;">© ${new Date().getFullYear()} Knovista Technologies Pvt Ltd. All rights reserved.</p>
    </div>
  </div>
</body>
</html>`;
}

export class NodemailerCertificateMailer implements ICertificateMailer {
  async send(params: SendCertificateEmailParams): Promise<void> {
    const {
      SMTP_HOST,
      SMTP_PORT,
      SMTP_USER,
      SMTP_PASS,
      SMTP_FROM_EMAIL,
      SMTP_FROM_NAME,
    } = env;

    if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS || !SMTP_FROM_EMAIL) {
      throw new AppError(
        'Certificate email transport is not configured',
        503,
        'EMAIL_NOT_CONFIGURED'
      );
    }

    const transport = nodemailer.createTransport({
      host: SMTP_HOST,
      port: SMTP_PORT,
      secure: SMTP_PORT === 465,
      auth: { user: SMTP_USER, pass: SMTP_PASS },
    });

    await transport.sendMail({
      from: { name: SMTP_FROM_NAME ?? 'Knovista', address: SMTP_FROM_EMAIL },
      to: params.toEmail,
      subject: 'Your Certificate from Knovista Technologies',
      html: buildCertificateEmailHtml(params),
      attachments: [
        {
          filename: `Certificate_${params.certificateId}.pdf`,
          path: params.attachmentPath,
          contentType: 'application/pdf',
        },
      ],
    });
  }
}

export class WhatsappCertificateNotifier implements ICertificateWhatsappNotifier {
  async notifyIssued(params: SendCertificateWhatsappParams): Promise<void> {
    if (!env.WHATSAPP_API_URL || !env.WHATSAPP_API_TOKEN) {
      logger.info(
        { certificateId: params.certificateId, studentId: params.studentId },
        'WhatsApp API not configured; skipping certificate notification'
      );
      return;
    }

    const normalizedPhone =
      params.phoneNumber.length === 10 ? `91${params.phoneNumber}` : params.phoneNumber;

    await axios.post(
      env.WHATSAPP_API_URL,
      {
        phoneNumber: normalizedPhone,
        template: {
          name: 'internship_certificate_issued',
          language: { code: 'en' },
          components: [
            {
              type: 'body',
              parameters: [{ type: 'text', text: params.studentFullName }],
            },
          ],
        },
      },
      {
        headers: {
          Authorization: `Bearer ${env.WHATSAPP_API_TOKEN}`,
        },
        timeout: 10000,
      }
    );
  }
}

