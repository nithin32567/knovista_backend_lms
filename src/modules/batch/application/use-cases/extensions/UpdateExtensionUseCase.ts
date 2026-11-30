import { IProgramExtensionRepository, UpdateExtensionData } from '../../../domain/repositories/IProgramExtensionRepository';
import { IStudentSectionRepository } from '../../../domain/repositories/IStudentSectionRepository';
import { UpdateExtensionInput } from '../../dto/ProgramExtensionDTO';
import { NotFoundError } from '../../../../../shared/errors/NotFoundError';

export class UpdateExtensionUseCase {
  constructor(
    private readonly extensionRepository: IProgramExtensionRepository,
    private readonly studentSectionRepository?: IStudentSectionRepository
  ) {}

  async execute(id: number, input: UpdateExtensionInput, reviewerId: number) {
    const status = input.status === 'accepted' ? 'Approved' : input.status === 'rejected' ? 'Rejected' : input.status;
    const updateData: UpdateExtensionData = {
      status,
      reviewedBy: reviewerId,
    };

    const updated = this.extensionRepository.reviewPending
      ? await this.extensionRepository.reviewPending(id, updateData)
      : await this.extensionRepository.update(id, updateData);
    if (!updated) {
      throw new NotFoundError('Extension request not found');
    }

    if (!this.extensionRepository.reviewPending && status === 'Approved' && this.studentSectionRepository) {
      const extension = await this.extensionRepository.findById(id);
      const section = extension ? await this.studentSectionRepository.findById(extension.studentSectionId) : null;
      if (extension && section?.endDate) {
        const nextEndDate = new Date(section.endDate);
        nextEndDate.setMonth(nextEndDate.getMonth() + extension.extensionMonths);
        await this.studentSectionRepository.update(section.id, { endDate: nextEndDate, updatedBy: reviewerId });
      }
    }

    return updated.toResponseObject();
  }
}

