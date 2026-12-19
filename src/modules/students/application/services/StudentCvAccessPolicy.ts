import { ForbiddenError } from '../../../../shared/errors/ForbiddenError';
import { GetRolePermissionsUseCase } from '../../../users/application/use-cases/GetRolePermissionsUseCase';
import {
  BatchScopedRole,
  isBatchScopedRole,
} from '../../../welfare/application/services/WelfareAccessService';

export interface StudentCvActor {
  id: number;
  type: 'student' | 'institution_user';
  role?: string | undefined;
}

export type StudentCvPermission = 'cv.view' | 'cv.create' | 'cv.edit' | 'cv.delete';

export type AssignedStudentIdsResolver = (
  userId: number,
  role: BatchScopedRole
) => Promise<number[]>;

export class StudentCvAccessPolicy {
  constructor(
    private readonly getRolePermissions: GetRolePermissionsUseCase,
    private readonly resolveAssignedStudentIds: AssignedStudentIdsResolver
  ) {}

  async requireAnyPermission(
    actor: StudentCvActor,
    requiredPermissions: StudentCvPermission[]
  ): Promise<void> {
    if (actor.type !== 'institution_user' || !actor.role) {
      throw new ForbiddenError('Institutional staff access required');
    }

    const { permissions } = await this.getRolePermissions.execute(actor.role);
    const hasAccess = requiredPermissions.some((permission) =>
      permissions.includes(permission)
    );

    if (!hasAccess) {
      throw new ForbiddenError(
        `Missing required permission: ${requiredPermissions.join(' or ')}`
      );
    }
  }

  async resolveAllowedStudentIds(actor: StudentCvActor): Promise<number[] | undefined> {
    if (actor.type !== 'institution_user' || !actor.role) {
      throw new ForbiddenError('Institutional staff access required');
    }

    if (isBatchScopedRole(actor.role)) {
      return this.resolveAssignedStudentIds(actor.id, actor.role);
    }

    return undefined;
  }

  async assertCanAccessStudent(actor: StudentCvActor, studentId: number): Promise<void> {
    const allowedStudentIds = await this.resolveAllowedStudentIds(actor);
    if (allowedStudentIds !== undefined && !allowedStudentIds.includes(studentId)) {
      throw new ForbiddenError('You do not have access to this student CV');
    }
  }
}

