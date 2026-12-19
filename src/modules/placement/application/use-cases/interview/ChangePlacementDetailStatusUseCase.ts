import { logger } from '../../../../../config/logger';
import { NotFoundError } from '../../../../../shared/errors/NotFoundError';
import { ChangePlacementDetailStatusInput } from '../../dto/PlacementCompanyDTO';
import { IPlacementNotifier } from '../../ports/IPlacementNotifier';
import { IPlacementCompanyRepository } from '../../../domain/repositories/IPlacementCompanyRepository';
import { PlacementAccessPolicy, PlacementActor } from '../../services/PlacementAccessPolicy';
import {
  SerializedPlacementDetail,
  serializePlacementDetail,
} from '../../services/placementResponseMapper';

function formatDisplayDate(date: Date): string {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const day = String(date.getUTCDate()).padStart(2, '0');
  const month = months[date.getUTCMonth()] ?? 'Jan';
  return `${day} ${month} ${date.getUTCFullYear()}`;
}

export class ChangePlacementDetailStatusUseCase {
  constructor(
    private readonly repository: IPlacementCompanyRepository,
    private readonly accessPolicy: PlacementAccessPolicy,
    private readonly notifier: IPlacementNotifier
  ) {}

  async execute(
    actor: PlacementActor,
    input: ChangePlacementDetailStatusInput
  ): Promise<SerializedPlacementDetail> {
    await this.accessPolicy.requirePermission(actor, 'placement-company.edit');

    const detail = await this.repository.findDetailById(input.record_id);
    if (!detail) {
      throw new NotFoundError('Placement detail not found.');
    }

    const isHold = input.status === 'hold';
    const order = input.order ?? 'first';

    const updated = await this.repository.updateDetailRoundStatus(detail.id, {
      order,
      status: input.status,
      updatedBy: actor.id,
      interviewDate: input.interview_date ?? undefined,
      remarks: input.remarks ?? undefined,
      isHold,
    });

    if (!isHold && input.status === 'scheduled' && input.interview_date && detail.studentId !== null) {
      const company = await this.repository.findCompanyById(detail.placementCompanyId);
      const companyName = company?.name ?? 'N/A';
      const formattedDate = formatDisplayDate(input.interview_date);
      const roundPrefix =
        order === 'third'
          ? 'Your third interview'
          : order === 'second'
            ? 'Your second interview'
            : 'Your interview';

      try {
        await this.notifier.notifyStudent(
          detail.studentId,
          'Placement Interview Scheduled',
          `${roundPrefix} for placement company '${companyName}' is scheduled on ${formattedDate}.`,
          'placement'
        );
      } catch (error) {
        logger.warn({ error, detailId: detail.id, studentId: detail.studentId }, 'Failed to notify student of interview schedule');
      }
    }

    return serializePlacementDetail(updated);
  }
}

