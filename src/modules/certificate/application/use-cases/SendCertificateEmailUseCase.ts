import fs from 'fs/promises';
import path from 'path';
import { logger } from '../../../../config/logger';
import { AppError } from '../../../../shared/errors/AppError';
import { NotFoundError } from '../../../../shared/errors/NotFoundError';
import { ICertificateRepository } from '../../domain/repositories/ICertificateRepository';
import { SendCertificateEmailInput } from '../dto/CertificateDTO';
import {
  ICertificateMailer,
  ICertificateWhatsappNotifier,
} from '../ports/ICertificateMailer';

function resolveSafeUploadPath(uploadsRoot: string, relativePath: string): string {
  const normalizedRoot = path.resolve(uploadsRoot);
  const cleaned = relativePath.replace(/^\/+/, '');
  const resolved = path.resolve(normalizedRoot, cleaned);
  if (!resolved.startsWith(`${normalizedRoot}${path.sep}`)) {
    throw new AppError('Invalid certificate file path', 400, 'INVALID_FILE_PATH');
  }
  return resolved;
}

export class SendCertificateEmailUseCase {
  constructor(
    private readonly certificateRepo: ICertificateRepository,
    private readonly mailer: ICertificateMailer,
    private readonly whatsappNotifier: ICertificateWhatsappNotifier,
    private readonly uploadsRoot: string = path.resolve(process.cwd(), 'uploads')
  ) {}

  async execute(input: SendCertificateEmailInput): Promise<{ email: string }> {
    const certificate = await this.certificateRepo.findByIdWithRelations(
      input.certificate_id
    );
    if (!certificate) {
      throw new NotFoundError('Certificate record not found');
    }

    if (!certificate.certificateFilePath) {
      throw new AppError(
        'No generated PDF available for this certificate',
        400,
        'PDF_NOT_GENERATED'
      );
    }

    const student = certificate.student;
    if (!student || !student.email) {
      throw new AppError(
        'Student email not available',
        422,
        'STUDENT_EMAIL_MISSING'
      );
    }

    const fullPath = resolveSafeUploadPath(
      this.uploadsRoot,
      certificate.certificateFilePath
    );

    try {
      await fs.access(fullPath);
    } catch {
      throw new NotFoundError('Certificate file not found on disk');
    }

    await this.mailer.send({
      toEmail: student.email,
      studentFirstName: student.firstName,
      studentLastName: student.lastName,
      certificateId: certificate.id,
      certificateTypeName: certificate.certificateType?.name ?? null,
      startDate: certificate.startDate,
      endDate: certificate.endDate,
      attachmentPath: fullPath,
      customMessage: input.message ?? null,
    });

    await this.certificateRepo.markEmailSent(certificate.id, new Date());

    const cleanPhone = student.mobileNo.replace(/\D+/g, '');
    if (cleanPhone.length > 0) {
      try {
        await this.whatsappNotifier.notifyIssued({
          phoneNumber: cleanPhone,
          studentFullName: `${student.firstName} ${student.lastName}`.trim(),
          certificateId: certificate.id,
          studentId: student.id,
        });
      } catch (err) {
        logger.warn(
          {
            err,
            certificateId: certificate.id,
            studentId: student.id,
          },
          'Certificate email sent but WhatsApp notification failed'
        );
      }
    } else {
      logger.warn(
        {
          certificateId: certificate.id,
          studentId: student.id,
        },
        'Certificate email sent but WhatsApp skipped due to missing mobile number'
      );
    }

    return { email: student.email };
  }
}

