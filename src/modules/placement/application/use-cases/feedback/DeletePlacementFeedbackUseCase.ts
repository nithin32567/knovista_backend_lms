import { NotFoundError } from '../../../../../shared/errors/NotFoundError';
import { IPlacementFeedbackRepository } from '../../../domain/repositories/IPlacementFeedbackRepository';
import { PlacementAccessPolicy, PlacementActor } from '../../services/PlacementAccessPolicy';

export class DeletePlacementFeedbackUseCase {
  constructor(
    private readonly repository: IPlacementFeedbackRepository,
    private readonly accessPolicy: PlacementAccessPolicy
  ) {}

  async execute(actor: PlacementActor, feedbackId: number): Promise<void> {
    await this.accessPolicy.requirePermission(actor, 'placement.edit');

    const existing = await this.repository.findFeedbackById(feedbackId);
    if (!existing) {
      throw new NotFoundError('Feedback not found');
    }

    await this.repository.deleteFeedbackById(feedbackId);
  }
}

