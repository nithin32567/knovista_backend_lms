import {
  AssignStudentToBatchCommand,
  EnrollmentOnboardingContext,
  EnrollmentRecord,
  IBatchEnrollmentRepository,
} from '../../../domain/repositories/IBatchEnrollmentRepository';
import { AssignStudentSectionInput } from '../../dto/BatchEnrollmentDTO';
import { IEnrollmentOnboardingNotifier } from '../../ports/IEnrollmentOnboardingNotifier';
import { BatchAccessPolicy, BatchActor } from '../batches/BatchAccessPolicy';

export type OnboardingNotificationFailureHandler = (
  error: unknown,
  context: EnrollmentOnboardingContext,
) => void;

export class AssignStudentToBatchUseCase {
  constructor(
    private readonly repository: IBatchEnrollmentRepository,
    private readonly access: BatchAccessPolicy,
    private readonly onboardingNotifier: IEnrollmentOnboardingNotifier,
    private readonly onNotificationError: OnboardingNotificationFailureHandler = () => undefined,
  ) {}

  async execute(actor: BatchActor, input: AssignStudentSectionInput): Promise<EnrollmentRecord> {
    await this.access.authorize(actor, 'assign');

    const command: AssignStudentToBatchCommand = {
      studentId: input.student_id,
      sectionId: input.section_id,
      batchId: input.batch_id,
      expectedStartDate: input.expected_start_date ? new Date(input.expected_start_date) : null,
      expectedEndDate: input.expected_end_date ? new Date(input.expected_end_date) : null,
      status: input.status,
      actorId: actor.id,
    };

    const { enrollment, onboarding } = await this.repository.assignToBatch(command);

    if (!onboarding.isDemoSection) {
      try {
        await this.onboardingNotifier.notifyAssigned(onboarding);
      } catch (error: unknown) {
        this.onNotificationError(error, onboarding);
      }
    }

    return enrollment;
  }
}

