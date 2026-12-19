import nodemailer from 'nodemailer';
import { env } from '../../../../config/env';
import { AppError } from '../../../../shared/errors/AppError';
import {
  IPlacementMailer,
  SendPlacementTermsEmailParams,
} from '../../application/ports/IPlacementMailer';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildPlacementEmailHtml(params: SendPlacementTermsEmailParams): string {
  const fullName = escapeHtml(`${params.studentFirstName} ${params.studentLastName}`.trim() || 'Student');
  const placementType = escapeHtml(params.placementTypeName);
  const sectionName = escapeHtml(params.sectionName ?? 'N/A');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Placement Terms and Conditions | Knovista</title>
</head>
<body style="margin:0; padding:0; background-color:#f4f4f4; font-family:'Helvetica Neue', Helvetica, Arial, sans-serif;">
  <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color:#f4f4f4; padding:40px 0;">
    <tr>
      <td align="center">
        <table width="600" border="0" cellpadding="0" cellspacing="0" style="width:100%; max-width:600px; background-color:#ffffff; border-radius:16px; overflow:hidden; box-shadow: 0 10px 30px rgba(0,0,0,0.1);">
          <tr>
            <td style="background-color:#ff5622; padding:40px; text-align:center;">
              <h1 style="color:#ffffff; margin:0; font-size:24px;">Placement Terms &amp; Conditions</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:40px 50px; color:#333333;">
              <p style="font-size:16px; line-height:1.6; margin:0 0 20px;">Dear ${fullName},</p>
              <p style="font-size:16px; line-height:1.6; margin:0 0 20px;">
                Please find attached the <strong>Placement Terms and Conditions</strong> (${placementType} - ${sectionName}) for interviews conducted through the Placement Department.
              </p>
              <p style="font-size:16px; line-height:1.6; margin:0 0 20px;">
                Kindly read the document carefully and reply to this email with your confirmation.
              </p>
              <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color:#fff1f0; border-left:4px solid #ff4d4f; margin:25px 0; border-radius:4px;">
                <tr>
                  <td style="padding:16px;">
                    <p style="margin:0; font-size:14px; color:#821c1a; line-height:1.5;">
                      <strong>Important:</strong> Non-compliance with these terms may affect your eligibility for future placement opportunities.
                    </p>
                  </td>
                </tr>
              </table>
              <p style="font-size:15px; margin:0; color:#888;">
                Regards,<br>
                <strong style="color:#000000; font-size:16px;">Placement Team</strong>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export class NodemailerPlacementMailer implements IPlacementMailer {
  async sendTermsEmail(params: SendPlacementTermsEmailParams): Promise<void> {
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
        'Placement email transport is not configured',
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
      subject: 'Placement Terms & Conditions',
      html: buildPlacementEmailHtml(params),
      attachments: [
        {
          filename: 'Terms_and_Conditions.pdf',
          path: params.attachmentPath,
          contentType: 'application/pdf',
        },
      ],
    });
  }
}

