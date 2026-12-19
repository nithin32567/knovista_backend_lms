import { Poster } from '../../domain/entities/Poster';
import { IPosterRepository } from '../../domain/repositories/IPosterRepository';
import { ListPostersQuery } from '../dto/PosterDTO';

export class ListPostersUseCase {
  constructor(private readonly posterRepository: IPosterRepository) {}

  async execute(query: ListPostersQuery): Promise<Poster[]> {
    return this.posterRepository.findAll({
      status: query.status,
    });
  }
}

