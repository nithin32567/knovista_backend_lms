import { logger } from '../../../../../config/logger';
import { AppError } from '../../../../../shared/errors/AppError';
import { NotFoundError } from '../../../../../shared/errors/NotFoundError';
import { AssignStudentToCompanyInput } from '../../dto/PlacementCompanyDTO';
import { IPlacementNotifier } from '../../ports/IPlacementNotifier';
import { IPlacementCompanyRepository } from '../../../domain/repositories/IPlacementCompanyRepository';
import { PlacementAccessPolicy, PlacementActor } from '../../services/PlacementAccessPolicy';
import {
  SerializedPlacementDetail,
  serializePlacementDetail,
} from '../../services/placementResponseMapper';

export class AssignStudentToCompanyUseCase {
  constructor(
    private readonly repository: IPlacementCompanyRepository,
    private readonly accessPolicy: PlacementAccessPolicy,
    private readonly notifier: IPlacementNotifier
  ) {}

  async execute(
    actor: PlacementActor,
    input: AssignStudentToCompanyInput
  ): Promise<SerializedPlacementDetail> {
    await this.accessPolicy.requirePermission(actor, 'placement-company.create');

    const company = await this.repository.findCompanyById(input.record_id);
    if (!company || company.isDeleted()) {
      throw new NotFoundError('Placement company not found.');
    }

    const studentExists = await this.repository.studentExists(input.student_id);
    if (!studentExists) {
      throw new NotFoundError('Student not found.');
    }

    const alreadyAssigned = await this.repository.isStudentAssignedToCompany(
      company.id,
      input.student_id
    );
    if (alreadyAssigned) {
      throw new AppError(
        'Student already assigned to this placement company.',
        409,
        'DUPLICATE_ASSIGNMENT'
      );
    }

    const detail = await this.repository.assignStudent({
      companyId: company.id,
      studentId: input.student_id,
      remarks: input.remark ?? input.remarks ?? null,
      status: input.status ?? 'pending',
      createdBy: actor.id,
    });

    try {
      await this.notifier.notifyStudent(
        input.student_id,
        'Placement Assignment',
        `You have been assigned to placement company: ${company.name}`,
        'placement'
      );
    } catch (error) {
      logger.warn({ error, studentId: input.student_id, companyId: company.id }, 'Failed to notify assigned student');
    }

    return serializePlacementDetail(detail);
  }
}

