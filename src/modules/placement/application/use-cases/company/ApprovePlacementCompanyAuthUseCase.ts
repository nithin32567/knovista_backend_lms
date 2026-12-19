import { AppError } from '../../../../../shared/errors/AppError';
import { NotFoundError } from '../../../../../shared/errors/NotFoundError';
import { ApproveAuthStatusInput } from '../../dto/PlacementCompanyDTO';
import { IPlacementCompanyRepository } from '../../../domain/repositories/IPlacementCompanyRepository';
import { PlacementAccessPolicy, PlacementActor } from '../../services/PlacementAccessPolicy';
import {
  SerializedPlacementCompany,
  serializePlacementCompany,
} from '../../services/placementResponseMapper';

export class ApprovePlacementCompanyAuthUseCase {
  constructor(
    private readonly repository: IPlacementCompanyRepository,
    private readonly accessPolicy: PlacementAccessPolicy
  ) {}

  async execute(
    actor: PlacementActor,
    input: ApproveAuthStatusInput
  ): Promise<SerializedPlacementCompany> {
    await this.accessPolicy.requirePermission(actor, 'placement-company.placement');

    const company = await this.repository.findCompanyById(input.record_id);
    if (!company) {
      throw new NotFoundError('Placement company not found.');
    }

    if (!company.isPendingApproval()) {
      throw new AppError(
        'Only pending records can be updated.',
        409,
        'INVALID_STATE_TRANSITION'
      );
    }

    const updated = await this.repository.approveCompanyAuthStatus(company.id, {
      authStatus: input.auth_status,
      authBy: actor.id,
      authAt: input.auth_at ?? new Date(),
    });

    return serializePlacementCompany(updated);
  }
}

