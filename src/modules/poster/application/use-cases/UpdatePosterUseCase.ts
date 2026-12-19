import { Poster } from '../../domain/entities/Poster';
import { IPosterRepository, UpdatePosterData } from '../../domain/repositories/IPosterRepository';
import { IPosterFileStorage } from '../ports/IPosterFileStorage';
import { UpdatePosterInput, parseUtcCalendarDate } from '../dto/PosterDTO';
import { NotFoundError } from '../../../../shared/errors/NotFoundError';
import { ValidationError } from '../../../../shared/errors/ValidationError';

export class UpdatePosterUseCase {
  constructor(
    private readonly posterRepository: IPosterRepository,
    private readonly fileStorage: IPosterFileStorage
  ) {}

  async execute(
    id: number,
    input: UpdatePosterInput,
    actorId: number,
    newImagePath: string | null
  ): Promise<Poster> {
    const existing = await this.posterRepository.findById(id);
    if (!existing || existing.isDeleted()) {
      throw new NotFoundError('Poster not found');
    }

    const nextStartDate =
      input.start_date === undefined
        ? existing.startDate
        : input.start_date === null
          ? null
          : parseUtcCalendarDate(input.start_date);

    const nextEndDate =
      input.end_date === undefined
        ? existing.endDate
        : input.end_date === null
          ? null
          : parseUtcCalendarDate(input.end_date);

    if (nextStartDate && nextEndDate && nextEndDate.getTime() < nextStartDate.getTime()) {
      throw new ValidationError('The given data was invalid.', {
        end_date: ['End date must be on or after start date'],
      });
    }

    const updateData: UpdatePosterData = {
      updatedBy: actorId,
    };

    if (input.title !== undefined) {
      updateData.title = input.title;
    }

    if (input.start_date !== undefined) {
      updateData.startDate = nextStartDate;
    }

    if (input.end_date !== undefined) {
      updateData.endDate = nextEndDate;
    }

    if (input.status !== undefined) {
      updateData.status = input.status;
    }

    if (newImagePath !== null) {
      updateData.image = newImagePath;
    }

    const updated = await this.posterRepository.update(id, updateData);

    if (newImagePath !== null && existing.image && existing.image !== newImagePath) {
      await this.fileStorage.deleteFile(existing.image);
    }

    return updated;
  }
}

