import { AppError } from '../../../../../shared/errors/AppError';
import { NotFoundError } from '../../../../../shared/errors/NotFoundError';
import { SoftDeletePlacementCompanyInput } from '../../dto/PlacementCompanyDTO';
import { IPlacementCompanyRepository } from '../../../domain/repositories/IPlacementCompanyRepository';
import { PlacementAccessPolicy, PlacementActor } from '../../services/PlacementAccessPolicy';
import {
  SerializedPlacementCompany,
  serializePlacementCompany,
} from '../../services/placementResponseMapper';

export class SoftDeletePlacementCompanyUseCase {
  constructor(
    private readonly repository: IPlacementCompanyRepository,
    private readonly accessPolicy: PlacementAccessPolicy
  ) {}

  async execute(
    actor: PlacementActor,
    input: SoftDeletePlacementCompanyInput
  ): Promise<SerializedPlacementCompany> {
    await this.accessPolicy.requirePermission(actor, 'placement-company.delete');

    const company = await this.repository.findCompanyById(input.record_id);
    if (!company) {
      throw new NotFoundError('Placement company not found.');
    }

    if (company.isDeleted()) {
      throw new AppError('Placement company already deleted.', 409, 'ALREADY_DELETED');
    }

    const deleted = await this.repository.softDeleteCompany(company.id, actor.id);
    return serializePlacementCompany(deleted);
  }
}

