import { Poster } from '../../domain/entities/Poster';
import { IPosterRepository } from '../../domain/repositories/IPosterRepository';
import { CreatePosterInput, parseUtcCalendarDate } from '../dto/PosterDTO';

export class CreatePosterUseCase {
  constructor(private readonly posterRepository: IPosterRepository) {}

  async execute(
    input: CreatePosterInput,
    actorId: number,
    imagePath: string | null
  ): Promise<Poster> {
    const startDate = input.start_date ? parseUtcCalendarDate(input.start_date) : null;
    const endDate = input.end_date ? parseUtcCalendarDate(input.end_date) : null;

    return this.posterRepository.create({
      title: input.title,
      startDate,
      endDate,
      image: imagePath,
      status: input.status,
      createdBy: actorId,
    });
  }
}

