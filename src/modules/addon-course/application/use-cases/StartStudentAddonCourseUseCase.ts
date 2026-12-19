import { IAddonCourseRepository } from '../../domain/repositories/IAddonCourseRepository';
import { NotFoundError } from '../../../../shared/errors/NotFoundError';

export class StartStudentAddonCourseUseCase {
  constructor(private readonly addonCourseRepo: IAddonCourseRepository) {}

  async execute(studentId: number, courseId: number) {
    const course = await this.addonCourseRepo.findActiveById(courseId);
    if (!course) {
      throw new NotFoundError('Addon course not found');
    }

    const result = await this.addonCourseRepo.startOrTouchStudentCourse(studentId, courseId);

    return {
      created: result.created,
      data: result.record.toResponseObject(),
    };
  }
}

