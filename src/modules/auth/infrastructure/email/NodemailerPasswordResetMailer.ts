import nodemailer from 'nodemailer';
import { env } from '../../../../config/env';
import { AppError } from '../../../../shared/errors/AppError';
import { IPasswordResetMailer } from '../../application/ports/IPasswordResetMailer';

export class NodemailerPasswordResetMailer implements IPasswordResetMailer {
  async send(email: string, otp: string, expiresAt: Date): Promise<void> {
    const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM_EMAIL, SMTP_FROM_NAME } = env;
    if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS || !SMTP_FROM_EMAIL) {
      throw new AppError('Password recovery email is not configured', 503, 'EMAIL_NOT_CONFIGURED');
    }

    const transport = nodemailer.createTransport({
      host: SMTP_HOST,
      port: SMTP_PORT,
      secure: SMTP_PORT === 465,
      auth: { user: SMTP_USER, pass: SMTP_PASS },
    });
    const expiryMinutes = Math.max(1, Math.ceil((expiresAt.getTime() - Date.now()) / 60000));
    await transport.sendMail({
      from: { name: SMTP_FROM_NAME ?? 'Knovista', address: SMTP_FROM_EMAIL },
      to: email,
      subject: 'Your Knovista password reset code',
      text: `Your password reset code is ${otp}. It expires in ${expiryMinutes} minutes.`,
      html: `<p>Your Knovista password reset code is:</p><p><strong>${otp}</strong></p><p>It expires in ${expiryMinutes} minutes.</p>`,
    });
  }
}
