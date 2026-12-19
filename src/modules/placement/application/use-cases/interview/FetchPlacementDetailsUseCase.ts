import { NotFoundError } from '../../../../../shared/errors/NotFoundError';
import { FetchPlacementDetailsInput } from '../../dto/PlacementCompanyDTO';
import { IPlacementCompanyRepository } from '../../../domain/repositories/IPlacementCompanyRepository';
import { PlacementAccessPolicy, PlacementActor } from '../../services/PlacementAccessPolicy';
import {
  SerializedPlacementDetail,
  serializePlacementDetail,
} from '../../services/placementResponseMapper';

export class FetchPlacementDetailsUseCase {
  constructor(
    private readonly repository: IPlacementCompanyRepository,
    private readonly accessPolicy: PlacementAccessPolicy
  ) {}

  async execute(
    actor: PlacementActor,
    input: FetchPlacementDetailsInput
  ): Promise<SerializedPlacementDetail[]> {
    await this.accessPolicy.requirePermission(actor, 'placement-company.view');

    const company = await this.repository.findCompanyById(input.placement_company_id);
    if (!company) {
      throw new NotFoundError('Placement company not found.');
    }

    const details = await this.repository.fetchDetailsByCompanyId(company.id);
    return details.map(serializePlacementDetail);
  }
}

