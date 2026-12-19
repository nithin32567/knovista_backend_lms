import { ListPlacementCompaniesQuery } from '../../dto/PlacementCompanyDTO';
import { IPlacementCompanyRepository } from '../../../domain/repositories/IPlacementCompanyRepository';
import { PlacementAccessPolicy, PlacementActor } from '../../services/PlacementAccessPolicy';
import {
  SerializedPlacementCompany,
  serializePlacementCompany,
} from '../../services/placementResponseMapper';

export class ListPlacementCompaniesUseCase {
  constructor(
    private readonly repository: IPlacementCompanyRepository,
    private readonly accessPolicy: PlacementAccessPolicy
  ) {}

  async execute(
    actor: PlacementActor,
    query: ListPlacementCompaniesQuery
  ): Promise<SerializedPlacementCompany[]> {
    await this.accessPolicy.requirePermission(actor, 'placement-company.view');

    const companies = await this.repository.listCompanies({
      sectionId: query.section_id,
      dateFrom: query.date_from,
      dateTo: query.date_to,
      name: query.name,
      location: query.location,
      contactPerson: query.contact_person,
      contactNumber: query.contact_number,
      createdUser: query.created_user,
    });

    return companies.map(serializePlacementCompany);
  }
}

