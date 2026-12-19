import { logger } from '../../../../../config/logger';
import { NotFoundError } from '../../../../../shared/errors/NotFoundError';
import { CreatePlacementCompanyInput } from '../../dto/PlacementCompanyDTO';
import { IPlacementNotifier } from '../../ports/IPlacementNotifier';
import { IPlacementCompanyRepository } from '../../../domain/repositories/IPlacementCompanyRepository';
import { PlacementAccessPolicy, PlacementActor } from '../../services/PlacementAccessPolicy';
import {
  SerializedPlacementCompany,
  serializePlacementCompany,
} from '../../services/placementResponseMapper';

export class CreatePlacementCompanyUseCase {
  constructor(
    private readonly repository: IPlacementCompanyRepository,
    private readonly accessPolicy: PlacementAccessPolicy,
    private readonly notifier: IPlacementNotifier
  ) {}

  async execute(
    actor: PlacementActor,
    input: CreatePlacementCompanyInput
  ): Promise<SerializedPlacementCompany> {
    await this.accessPolicy.requirePermission(actor, 'placement-company.create');

    const sectionId = input.intership_program ?? null;
    if (sectionId !== null) {
      const exists = await this.repository.sectionExists(sectionId);
      if (!exists) {
        throw new NotFoundError('Internship program section not found');
      }
    }

    const authStatus = input.auth_status ?? 'pending';
    const company = await this.repository.createCompany({
      name: input.name,
      noOfVaccancies: input.no_of_vaccancies ?? null,
      date: input.date ?? null,
      contactPerson: input.contact_person ?? null,
      contactNumber: input.contact_number ?? null,
      intershipProgram: sectionId,
      email: input.email ?? null,
      location: input.location ?? null,
      salaryPackage: input.salary_package ?? null,
      jobDescription: input.job_description ?? null,
      status: input.status ?? 'active',
      createdBy: actor.id,
      updatedBy: actor.id,
      authStatus,
      authAt: authStatus === 'approved' ? (input.auth_at ?? new Date()) : (input.auth_at ?? null),
      authBy: authStatus === 'approved' ? actor.id : null,
    });

    if (company.isPendingApproval()) {
      try {
        await this.notifier.notifyCompanyApprovers(
          company.name,
          `New placement company "${company.name}" is available for approval.`
        );
      } catch (error) {
        logger.warn({ error, companyId: company.id }, 'Failed to notify placement company approvers');
      }
    }

    return serializePlacementCompany(company);
  }
}

