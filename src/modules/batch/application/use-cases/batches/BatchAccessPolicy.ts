import { ForbiddenError } from '../../../../../shared/errors/ForbiddenError';
import { GetRolePermissionsUseCase } from '../../../../users/application/use-cases/GetRolePermissionsUseCase';
import { BatchCatalogScope } from '../../../domain/repositories/IBatchRepository';

export interface BatchActor {
  id: number;
  type: 'student' | 'institution_user';
  role?: string;
}

type BatchAction = 'view' | 'create' | 'edit' | 'delete' | 'assign';

export class BatchAccessPolicy {
  constructor(private readonly permissions: GetRolePermissionsUseCase) {}

  async authorize(actor: BatchActor, action: BatchAction): Promise<BatchCatalogScope> {
    if (actor.type !== 'institution_user' || !actor.role) {
      throw new ForbiddenError('Institutional staff access required');
    }

    const { permissions } = await this.permissions.execute(actor.role);
    if (!permissions.includes(`batches.${action}`)) {
      throw new ForbiddenError('You do not have permission for this batch operation');
    }

    switch (actor.role.trim().toLowerCase()) {
      case 'admin':
      case 'team lead':
        return { type: 'all' };
      case 'tutor':
      case 'instructor':
        return { type: 'assigned', staffId: actor.id, assignment: 'tutor' };
      case 'quality analyst':
        return { type: 'assigned', staffId: actor.id, assignment: 'qualityAnalyst' };
      case 'placement officer':
        return { type: 'assigned', staffId: actor.id, assignment: 'placementOfficer' };
      case 'sales analyst':
        return { type: 'studentCreator', staffId: actor.id };
      default:
        throw new ForbiddenError('You do not have access to batches');
    }
  }
}
