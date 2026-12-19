import { logger } from '../../../../config/logger';
import { IEnrollmentOnboardingNotifier } from '../../application/ports/IEnrollmentOnboardingNotifier';
import { EnrollmentOnboardingContext } from '../../domain/repositories/IBatchEnrollmentRepository';

export class LoggingEnrollmentOnboardingNotifier implements IEnrollmentOnboardingNotifier {
  async notifyAssigned(context: EnrollmentOnboardingContext): Promise<void> {
    logger.info({
      studentSectionId: context.studentSectionId,
      studentId: context.student.id,
      sectionId: context.section.id,
      batchId: context.batch.id,
      status: context.status,
      hasTutor: context.batch.tutor !== null,
      hasQualityAnalyst: context.batch.qualityAnalyst !== null,
      hasPlacementOfficer: context.batch.placementOfficer !== null,
    }, 'Enrollment onboarding notification queued via logged adapter');
  }
}

