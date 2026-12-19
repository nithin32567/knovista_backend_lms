import { EnrollmentOnboardingContext } from '../../domain/repositories/IBatchEnrollmentRepository';

export interface IEnrollmentOnboardingNotifier {
  notifyAssigned(context: EnrollmentOnboardingContext): Promise<void>;
}

