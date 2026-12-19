import { IAddonCourseRepository, SyncVideoItemData, UpdateAddonCourseData } from '../../domain/repositories/IAddonCourseRepository';
import { UpdateAddonCourseInput } from '../dto/AddonCourseDTO';
import { NotFoundError } from '../../../../shared/errors/NotFoundError';
import { ValidationError } from '../../../../shared/errors/ValidationError';

export interface UpdateAddonCourseFiles {
  iconPath?: string | undefined;
  coverImagePath?: string | undefined;
  videoThumbnailPaths?: Record<number, string> | undefined;
}

export class UpdateAddonCourseUseCase {
  constructor(private readonly addonCourseRepo: IAddonCourseRepository) {}

  async execute(
    courseId: number,
    input: UpdateAddonCourseInput,
    userId: number,
    files: UpdateAddonCourseFiles
  ) {
    const existingCourse = await this.addonCourseRepo.findById(courseId);
    if (!existingCourse) {
      throw new NotFoundError('Addon course not found');
    }

    let syncVideos: SyncVideoItemData[] | undefined;
    if (input.videos !== undefined) {
      const requestedIds = Array.from(
        new Set(
          input.videos
            .map((video) => video.id)
            .filter((id): id is number => id !== undefined)
        )
      );

      if (requestedIds.length > 0) {
        const validCount = await this.addonCourseRepo.countValidVideoIdsForCourse(
          courseId,
          requestedIds
        );
        if (validCount !== requestedIds.length) {
          throw new ValidationError('One or more videos do not belong to this addon course');
        }
      }

      syncVideos = input.videos.map((video, index) => ({
        id: video.id,
        title: video.title,
        description: video.description ?? null,
        dyntubeVideoId: video.dyntube_video_id,
        thumbnail: files.videoThumbnailPaths?.[index] ?? undefined,
        duration: video.duration ?? null,
        priority: video.priority ?? index,
        status: video.status,
      }));
    }

    const updateData: UpdateAddonCourseData = {
      name: input.name,
      description: input.description,
      icon: files.iconPath,
      coverImage: files.coverImagePath,
      status: input.status,
      updatedBy: userId,
      videos: syncVideos,
    };

    const result = await this.addonCourseRepo.updateWithVideos(courseId, updateData);
    return {
      course: result.course.toResponseObject(),
      removedFiles: result.removedFiles,
    };
  }
}

