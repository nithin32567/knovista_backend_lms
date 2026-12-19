import { IAddonCourseRepository } from '../../domain/repositories/IAddonCourseRepository';
import { CompleteAddonCourseVideoInput } from '../dto/AddonCourseDTO';
import { NotFoundError } from '../../../../shared/errors/NotFoundError';
import { ForbiddenError } from '../../../../shared/errors/ForbiddenError';
import { ValidationError } from '../../../../shared/errors/ValidationError';

export interface CompleteVideoActor {
  id: number;
  type: 'student' | 'institution_user';
}

export class CompleteAddonCourseVideoUseCase {
  constructor(private readonly addonCourseRepo: IAddonCourseRepository) {}

  async execute(input: CompleteAddonCourseVideoInput, actor: CompleteVideoActor) {
    if (actor.type === 'student' && actor.id !== input.student_id) {
      throw new ForbiddenError("You are not allowed to update this student's progress");
    }

    const studentExists = await this.addonCourseRepo.studentExists(input.student_id);
    if (!studentExists) {
      throw new ValidationError('The selected student_id is invalid');
    }

    const course = await this.addonCourseRepo.findActiveById(input.addon_course_id);
    if (!course) {
      throw new NotFoundError('Addon course not found');
    }

    const video = await this.addonCourseRepo.findActiveVideoById(
      input.addon_course_id,
      input.addon_course_video_id
    );
    if (!video) {
      throw new NotFoundError('Video not found in this addon course');
    }

    const result = await this.addonCourseRepo.completeVideo(
      input.student_id,
      input.addon_course_id,
      input.addon_course_video_id
    );

    return {
      student_addon_course: result.studentAddonCourse.toResponseObject(),
      total_videos: result.totalVideos,
      completed_videos: result.completedVideos,
      completed_video_ids: result.completedVideoIds,
    };
  }
}

