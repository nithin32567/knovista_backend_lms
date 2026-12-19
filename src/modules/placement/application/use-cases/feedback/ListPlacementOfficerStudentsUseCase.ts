import { NotFoundError } from '../../../../../shared/errors/NotFoundError';
import { PlacementOfficerStudentsQuery } from '../../dto/PlacementFeedbackDTO';
import { PlacementOfficerStudentItem } from '../../../domain/entities/PlacementFeedback';
import { IPlacementFeedbackRepository } from '../../../domain/repositories/IPlacementFeedbackRepository';
import { PlacementAccessPolicy, PlacementActor } from '../../services/PlacementAccessPolicy';

export class ListPlacementOfficerStudentsUseCase {
  constructor(
    private readonly repository: IPlacementFeedbackRepository,
    private readonly accessPolicy: PlacementAccessPolicy
  ) {}

  async execute(
    actor: PlacementActor,
    query: PlacementOfficerStudentsQuery
  ): Promise<PlacementOfficerStudentItem[]> {
    const placementOfficerId = await this.accessPolicy.resolvePlacementOfficerFilter(
      actor,
      query.placement_officer_id
    );

    const officerExists = await this.repository.institutionUserExists(placementOfficerId);
    if (!officerExists) {
      throw new NotFoundError('Placement officer not found');
    }

    if (query.quality_analyst_id !== undefined) {
      const qaExists = await this.repository.institutionUserExists(query.quality_analyst_id);
      if (!qaExists) {
        throw new NotFoundError('Quality analyst not found');
      }
    }

    if (query.batch_id !== undefined) {
      const batchExists = await this.repository.batchExists(query.batch_id);
      if (!batchExists) {
        throw new NotFoundError('Batch not found');
      }
    }

    return this.repository.listPlacementOfficerStudents({
      placementOfficerId,
      qualityAnalystId: query.quality_analyst_id,
      batchId: query.batch_id,
    });
  }
}

