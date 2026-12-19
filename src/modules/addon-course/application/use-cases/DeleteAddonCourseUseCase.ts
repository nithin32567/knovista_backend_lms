import { IAddonCourseRepository } from '../../domain/repositories/IAddonCourseRepository';
import { NotFoundError } from '../../../../shared/errors/NotFoundError';

export class DeleteAddonCourseUseCase {
  constructor(private readonly addonCourseRepo: IAddonCourseRepository) {}

  async execute(courseId: number, userId: number): Promise<void> {
    const course = await this.addonCourseRepo.findById(courseId);
    if (!course) {
      throw new NotFoundError('Addon course not found');
    }

    await this.addonCourseRepo.softDeleteCourse(courseId, userId);
  }
}

