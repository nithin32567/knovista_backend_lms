import fs from 'fs/promises';
import path from 'path';
import { AppError } from '../../../../../shared/errors/AppError';
import { NotFoundError } from '../../../../../shared/errors/NotFoundError';
import { SendPlacementEmailInput } from '../../dto/PlacementFeedbackDTO';
import { IPlacementMailer } from '../../ports/IPlacementMailer';
import { IPlacementTermsPdfGenerator } from '../../ports/IPlacementTermsPdfGenerator';
import { IPlacementFeedbackRepository } from '../../../domain/repositories/IPlacementFeedbackRepository';
import { PlacementAccessPolicy, PlacementActor } from '../../services/PlacementAccessPolicy';

function formatShortDate(date: Date): string {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const day = String(date.getDate()).padStart(2, '0');
  const month = months[date.getMonth()] ?? 'Jan';
  return `${day} ${month} ${date.getFullYear()}`;
}

function formatDateTime(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}`;
}

export interface SendPlacementTermsEmailResult {
  toEmail: string;
  data: {
    placement_id: number;
    email_sent_at: string;
  };
}

export class SendPlacementTermsEmailUseCase {
  constructor(
    private readonly repository: IPlacementFeedbackRepository,
    private readonly accessPolicy: PlacementAccessPolicy,
    private readonly pdfGenerator: IPlacementTermsPdfGenerator,
    private readonly mailer: IPlacementMailer,
    private readonly uploadsRoot: string = path.resolve(process.cwd(), 'uploads')
  ) {}

  async execute(
    actor: PlacementActor,
    input: SendPlacementEmailInput
  ): Promise<SendPlacementTermsEmailResult> {
    await this.accessPolicy.requirePermission(actor, 'placement.edit');

    const context = await this.repository.findPlacementEmailContext(input.placement_id);
    if (!context) {
      throw new NotFoundError('Placement not found');
    }

    if (!context.studentEmail) {
      throw new AppError('Student email not available', 422, 'STUDENT_EMAIL_MISSING');
    }

    if (!context.sendEmailEnabled) {
      throw new AppError(
        'Email sending is not enabled for this placement type',
        422,
        'EMAIL_NOT_ENABLED'
      );
    }

    const fullName = `${context.studentFirstName} ${context.studentLastName}`.trim();
    const pdfBuffer = await this.pdfGenerator.generate({
      studentFullName: fullName,
      placementTypeName: context.placementTypeName,
      dateFormatted: formatShortDate(new Date()),
    });

    const termsDir = path.join(this.uploadsRoot, 'placement_terms');
    await fs.mkdir(termsDir, { recursive: true });
    const fileName = `terms_conditions_${context.studentId}_${Date.now()}.pdf`;
    const filePath = path.join(termsDir, fileName);
    await fs.writeFile(filePath, pdfBuffer);

    await this.mailer.sendTermsEmail({
      toEmail: context.studentEmail,
      studentFirstName: context.studentFirstName,
      studentLastName: context.studentLastName,
      placementTypeName: context.placementTypeName,
      sectionName: context.sectionName,
      attachmentPath: filePath,
    });

    const sentAt = new Date();
    await this.repository.markPlacementEmailSent(context.placementId, sentAt);

    return {
      toEmail: context.studentEmail,
      data: {
        placement_id: context.placementId,
        email_sent_at: formatDateTime(sentAt),
      },
    };
  }
}

