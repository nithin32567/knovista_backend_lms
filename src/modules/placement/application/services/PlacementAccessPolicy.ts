import { ForbiddenError } from '../../../../shared/errors/ForbiddenError';
import { GetRolePermissionsUseCase } from '../../../users/application/use-cases/GetRolePermissionsUseCase';

export interface PlacementActor {
  id: number;
  type: 'student' | 'institution_user';
  role?: string | undefined;
}

export type PlacementPermission =
  | 'placement-company.view'
  | 'placement-company.create'
  | 'placement-company.edit'
  | 'placement-company.delete'
  | 'placement-company.placement'
  | 'placement.view'
  | 'placement.edit';

export class PlacementAccessPolicy {
  constructor(private readonly getRolePermissions: GetRolePermissionsUseCase) {}

  async requirePermission(actor: PlacementActor, permission: PlacementPermission): Promise<void> {
    if (actor.type !== 'institution_user' || !actor.role) {
      throw new ForbiddenError('Institutional staff access required');
    }

    const { permissions } = await this.getRolePermissions.execute(actor.role);
    if (!permissions.includes(permission)) {
      throw new ForbiddenError(`Missing required permission: ${permission}`);
    }
  }

  async resolvePlacementOfficerFilter(
    actor: PlacementActor,
    requestedOfficerId?: number | undefined
  ): Promise<number> {
    if (actor.type !== 'institution_user' || !actor.role) {
      throw new ForbiddenError('Institutional staff access required');
    }

    const roleNormalized = actor.role.trim().toLowerCase();
    const { permissions } = await this.getRolePermissions.execute(actor.role);
    const canView =
      permissions.includes('placement.view') || permissions.includes('placement-company.view');

    if (!canView) {
      throw new ForbiddenError('You do not have permission to view placement officer students');
    }

    if (roleNormalized === 'placement officer') {
      if (requestedOfficerId !== undefined && requestedOfficerId !== actor.id) {
        throw new ForbiddenError('You can only view students assigned to your placement batches');
      }
      return actor.id;
    }

    if (roleNormalized === 'admin' || roleNormalized === 'team lead') {
      return requestedOfficerId ?? actor.id;
    }

    throw new ForbiddenError('You do not have access to placement officer rosters');
  }
}

