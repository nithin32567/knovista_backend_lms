import { IAddonCourseRepository } from '../../domain/repositories/IAddonCourseRepository';
import { NotFoundError } from '../../../../shared/errors/NotFoundError';

export class GetAddonCourseUseCase {
  constructor(private readonly addonCourseRepo: IAddonCourseRepository) {}

  async execute(courseId: number) {
    const course = await this.addonCourseRepo.findById(courseId);
    if (!course) {
      throw new NotFoundError('Addon course not found');
    }

    return course.toResponseObject();
  }
}

