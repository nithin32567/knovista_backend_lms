import { IAddonCourseRepository } from '../../domain/repositories/IAddonCourseRepository';
import { NotFoundError } from '../../../../shared/errors/NotFoundError';
import { resolveAddonStorageUrl } from '../../domain/entities/AddonCourseVideo';

export class GetStudentAddonCourseVideosUseCase {
  constructor(private readonly addonCourseRepo: IAddonCourseRepository) {}

  async execute(studentId: number, courseId: number) {
    const course = await this.addonCourseRepo.findActiveById(courseId);
    if (!course) {
      throw new NotFoundError('Addon course not found');
    }

    const videos = await this.addonCourseRepo.listActiveVideosByCourse(courseId);
    const videoIds = videos.map((v) => v.id);
    const completions = await this.addonCourseRepo.listStudentVideoCompletions(
      studentId,
      videoIds
    );

    const completionMap = new Map(completions.map((c) => [c.addonCourseVideoId, c]));

    let lastCompletedVideoId: number | null = null;
    let maxTimestamp = -1;
    let maxCompletionId = -1;
    for (const c of completions) {
      const ts = c.completedDatetime.getTime();
      if (ts > maxTimestamp || (ts === maxTimestamp && c.id > maxCompletionId)) {
        maxTimestamp = ts;
        maxCompletionId = c.id;
        lastCompletedVideoId = c.addonCourseVideoId;
      }
    }

    const formattedVideos = videos.map((video) => {
      const completion = completionMap.get(video.id);
      return {
        id: video.id,
        addon_course_id: video.addonCourseId,
        title: video.title,
        description: video.description,
        dyntube_video_id: video.dyntubeVideoId,
        thumbnail: video.thumbnail,
        thumbnail_url: resolveAddonStorageUrl(video.thumbnail),
        duration: video.duration,
        priority: video.priority,
        status: completion ? 'completed' : 'not_completed',
        completed_datetime: completion ? completion.completedDatetime.toISOString() : null,
        is_last_completed: video.id === lastCompletedVideoId,
      };
    });

    const progress = await this.addonCourseRepo.findStudentCourse(studentId, courseId);

    return {
      course: {
        id: course.id,
        name: course.name,
        description: course.description,
        icon: course.icon,
        cover_image: course.coverImage,
        icon_url: resolveAddonStorageUrl(course.icon),
        cover_image_url: resolveAddonStorageUrl(course.coverImage),
      },
      progress: progress
        ? {
            id: progress.id,
            start_datetime: progress.startDatetime.toISOString(),
            last_updated: progress.lastUpdated.toISOString(),
            end_datetime: progress.endDatetime ? progress.endDatetime.toISOString() : null,
            status: progress.status,
          }
        : null,
      total_videos: formattedVideos.length,
      completed_videos: completions.length,
      last_completed_video_id: lastCompletedVideoId,
      videos: formattedVideos,
    };
  }
}

