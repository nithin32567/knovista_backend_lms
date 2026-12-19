import { IPosterRepository } from '../../domain/repositories/IPosterRepository';
import { NotFoundError } from '../../../../shared/errors/NotFoundError';

export class DeletePosterUseCase {
  constructor(private readonly posterRepository: IPosterRepository) {}

  async execute(id: number, actorId: number): Promise<void> {
    const existing = await this.posterRepository.findById(id);
    if (!existing || existing.isDeleted()) {
      throw new NotFoundError('Poster not found');
    }

    await this.posterRepository.softDelete(id, actorId);
  }
}

