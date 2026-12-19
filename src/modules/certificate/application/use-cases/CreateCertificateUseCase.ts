import { NotFoundError } from '../../../../shared/errors/NotFoundError';
import { ICertificateRepository } from '../../domain/repositories/ICertificateRepository';
import { CreateCertificateInput } from '../dto/CertificateDTO';

export class CreateCertificateUseCase {
  constructor(private readonly certificateRepo: ICertificateRepository) {}

  async execute(input: CreateCertificateInput, actorId: number) {
    const sectionExists = await this.certificateRepo.studentSectionExists(
      input.student_section_id
    );
    if (!sectionExists) {
      throw new NotFoundError('Student section not found');
    }

    const certType = await this.certificateRepo.findTypeById(
      input.certificate_type_id
    );
    if (!certType) {
      throw new NotFoundError('Certificate type not found');
    }

    const startDate = input.start_date ? new Date(input.start_date) : null;
    const endDate = input.end_date ? new Date(input.end_date) : null;
    const currentYear = new Date().getFullYear();

    const created = await this.certificateRepo.createWithSequentialNumber({
      studentSectionId: input.student_section_id,
      certificateTypeId: input.certificate_type_id,
      startDate,
      endDate,
      isPlacementNeeded: input.is_placement_needed,
      createdBy: actorId,
      year: currentYear,
    });

    return created.toCreatedResponseObject();
  }
}

