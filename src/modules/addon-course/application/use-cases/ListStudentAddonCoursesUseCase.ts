import { IAddonCourseRepository } from '../../domain/repositories/IAddonCourseRepository';
import { ListStudentAddonCoursesQuery } from '../dto/AddonCourseDTO';
import { buildPaginationMeta } from '../../../../shared/utils/pagination';
import { resolveAddonStorageUrl } from '../../domain/entities/AddonCourseVideo';

export class ListStudentAddonCoursesUseCase {
  constructor(private readonly addonCourseRepo: IAddonCourseRepository) {}

  async execute(query: ListStudentAddonCoursesQuery) {
    const result = await this.addonCourseRepo.findManyActiveForStudent({
      name: query.name,
      page: query.page,
      perPage: query.per_page,
    });

    const items = result.items.map((course) => ({
      id: course.id,
      name: course.name,
      description: course.description,
      icon: course.icon,
      cover_image: course.coverImage,
      icon_url: resolveAddonStorageUrl(course.icon),
      cover_image_url: resolveAddonStorageUrl(course.coverImage),
      created_at: course.createdAt ? course.createdAt.toISOString() : null,
      videos_count: course.videosCount ?? 0,
      videos: (course.videos ?? []).map((v) => ({
        id: v.id,
        addon_course_id: v.addonCourseId,
        title: v.title,
        description: v.description,
        dyntube_video_id: v.dyntubeVideoId,
        thumbnail: v.thumbnail,
        thumbnail_url: resolveAddonStorageUrl(v.thumbnail),
        duration: v.duration,
        priority: v.priority,
      })),
    }));

    return {
      items,
      pagination: buildPaginationMeta(query.page, query.per_page, result.total),
    };
  }
}

