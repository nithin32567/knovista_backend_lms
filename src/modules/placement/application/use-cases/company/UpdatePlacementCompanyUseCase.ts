import { logger } from '../../../../../config/logger';
import { NotFoundError } from '../../../../../shared/errors/NotFoundError';
import { UpdatePlacementCompanyInput } from '../../dto/PlacementCompanyDTO';
import { IPlacementNotifier } from '../../ports/IPlacementNotifier';
import {
  IPlacementCompanyRepository,
  UpdatePlacementCompanyData,
} from '../../../domain/repositories/IPlacementCompanyRepository';
import { PlacementAccessPolicy, PlacementActor } from '../../services/PlacementAccessPolicy';
import {
  SerializedPlacementCompany,
  serializePlacementCompany,
} from '../../services/placementResponseMapper';

export class UpdatePlacementCompanyUseCase {
  constructor(
    private readonly repository: IPlacementCompanyRepository,
    private readonly accessPolicy: PlacementAccessPolicy,
    private readonly notifier: IPlacementNotifier
  ) {}

  async execute(
    actor: PlacementActor,
    input: UpdatePlacementCompanyInput
  ): Promise<SerializedPlacementCompany> {
    await this.accessPolicy.requirePermission(actor, 'placement-company.edit');

    const existing = await this.repository.findCompanyById(input.record_id);
    if (!existing) {
      throw new NotFoundError('Placement company not found.');
    }

    if (input.intership_program !== undefined && input.intership_program !== null) {
      const exists = await this.repository.sectionExists(input.intership_program);
      if (!exists) {
        throw new NotFoundError('Internship program section not found');
      }
    }

    const updateData: UpdatePlacementCompanyData = {
      updatedBy: actor.id,
    };

    if (input.name !== undefined && input.name !== null) {
      updateData.name = input.name;
    }
    if (input.no_of_vaccancies !== undefined) {
      updateData.noOfVaccancies = input.no_of_vaccancies;
    }
    if (input.date !== undefined) {
      updateData.date = input.date;
    }
    if (input.contact_person !== undefined) {
      updateData.contactPerson = input.contact_person;
    }
    if (input.contact_number !== undefined) {
      updateData.contactNumber = input.contact_number;
    }
    if (input.intership_program !== undefined) {
      updateData.intershipProgram = input.intership_program;
    }
    if (input.email !== undefined) {
      updateData.email = input.email;
    }
    if (input.location !== undefined) {
      updateData.location = input.location;
    }
    if (input.salary_package !== undefined) {
      updateData.salaryPackage = input.salary_package;
    }
    if (input.job_description !== undefined) {
      updateData.jobDescription = input.job_description;
    }
    if (input.status !== undefined && input.status !== null) {
      updateData.status = input.status;
    }
    if (input.auth_status !== undefined && input.auth_status !== null) {
      updateData.authStatus = input.auth_status;
      if (input.auth_at !== undefined) {
        updateData.authAt = input.auth_at;
      }
      if (input.auth_status === 'approved' || input.auth_status === 'rejected') {
        updateData.authBy = actor.id;
      }
    }

    const updated = await this.repository.updateCompany(existing.id, updateData);

    if (input.auth_status === 'pending') {
      try {
        await this.notifier.notifyCompanyApprovers(
          updated.name,
          `Placement company "${updated.name}" requires approval after update.`
        );
      } catch (error) {
        logger.warn({ error, companyId: updated.id }, 'Failed to notify placement company approvers');
      }
    }

    return serializePlacementCompany(updated);
  }
}

