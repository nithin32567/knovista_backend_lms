import { IAddonCourseRepository } from '../../domain/repositories/IAddonCourseRepository';
import { NotFoundError } from '../../../../shared/errors/NotFoundError';

export class DeleteAddonCourseVideoUseCase {
  constructor(private readonly addonCourseRepo: IAddonCourseRepository) {}

  async execute(courseId: number, videoId: number, userId: number) {
    const course = await this.addonCourseRepo.findById(courseId);
    if (!course) {
      throw new NotFoundError('Addon course not found');
    }

    const video = await this.addonCourseRepo.findVideoById(courseId, videoId);
    if (!video) {
      throw new NotFoundError('Video not found in this addon course');
    }

    const updatedCourse = await this.addonCourseRepo.softDeleteVideo(courseId, videoId, userId);
    return updatedCourse.toResponseObject();
  }
}

