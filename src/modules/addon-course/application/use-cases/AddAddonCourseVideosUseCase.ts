import { IAddonCourseRepository, CreateVideoItemData } from '../../domain/repositories/IAddonCourseRepository';
import { AddAddonCourseVideosInput } from '../dto/AddonCourseDTO';
import { NotFoundError } from '../../../../shared/errors/NotFoundError';

export class AddAddonCourseVideosUseCase {
  constructor(private readonly addonCourseRepo: IAddonCourseRepository) {}

  async execute(
    courseId: number,
    input: AddAddonCourseVideosInput,
    userId: number,
    thumbnailPaths: Record<number, string>
  ) {
    const course = await this.addonCourseRepo.findById(courseId);
    if (!course) {
      throw new NotFoundError('Addon course not found');
    }

    const items: CreateVideoItemData[] = input.videos.map((video, index) => ({
      title: video.title,
      description: video.description ?? null,
      dyntubeVideoId: video.dyntube_video_id,
      thumbnail: thumbnailPaths[index] ?? null,
      duration: video.duration ?? null,
      priority: video.priority,
      status: video.status,
    }));

    const result = await this.addonCourseRepo.addVideos(courseId, items, userId);

    return {
      added_videos: result.addedVideos.map((v) => v.toResponseObject()),
      course: result.course.toResponseObject(),
    };
  }
}

