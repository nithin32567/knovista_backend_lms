import { IAddonCourseRepository } from '../../domain/repositories/IAddonCourseRepository';
import { UpdateAddonCourseVideoInput } from '../dto/AddonCourseDTO';
import { NotFoundError } from '../../../../shared/errors/NotFoundError';
import { ValidationError } from '../../../../shared/errors/ValidationError';

export class UpdateAddonCourseVideoUseCase {
  constructor(private readonly addonCourseRepo: IAddonCourseRepository) {}

  async execute(
    courseId: number,
    videoId: number,
    input: UpdateAddonCourseVideoInput,
    userId: number,
    thumbnailPath?: string | undefined
  ) {
    const course = await this.addonCourseRepo.findById(courseId);
    if (!course) {
      throw new NotFoundError('Addon course not found');
    }

    const existingVideo = await this.addonCourseRepo.findVideoById(courseId, videoId);
    if (!existingVideo) {
      throw new NotFoundError('Video not found in this addon course');
    }

    const hasUpdates =
      input.title !== undefined ||
      input.description !== undefined ||
      input.dyntube_video_id !== undefined ||
      input.duration !== undefined ||
      input.priority !== undefined ||
      input.status !== undefined ||
      thumbnailPath !== undefined;

    if (!hasUpdates) {
      throw new ValidationError(
        'No fields to update. Send title, description, dyntube_video_id, thumbnail, duration, priority or status.'
      );
    }

    const result = await this.addonCourseRepo.updateVideo(courseId, videoId, {
      title: input.title,
      description: input.description,
      dyntubeVideoId: input.dyntube_video_id,
      thumbnail: thumbnailPath,
      duration: input.duration,
      priority: input.priority,
      status: input.status,
      updatedBy: userId,
    });

    return {
      video: result.video.toResponseObject(),
      oldThumbnail: result.oldThumbnail,
    };
  }
}

