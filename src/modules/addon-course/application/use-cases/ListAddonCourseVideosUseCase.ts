import { IAddonCourseRepository } from '../../domain/repositories/IAddonCourseRepository';
import { ListAddonCourseVideosQuery } from '../dto/AddonCourseDTO';
import { NotFoundError } from '../../../../shared/errors/NotFoundError';
import { buildPaginationMeta } from '../../../../shared/utils/pagination';
import { resolveAddonStorageUrl } from '../../domain/entities/AddonCourseVideo';

export class ListAddonCourseVideosUseCase {
  constructor(private readonly addonCourseRepo: IAddonCourseRepository) {}

  async execute(courseId: number, query: ListAddonCourseVideosQuery) {
    const course = await this.addonCourseRepo.findById(courseId);
    if (!course) {
      throw new NotFoundError('Addon course not found');
    }

    const result = await this.addonCourseRepo.listVideos({
      addonCourseId: courseId,
      title: query.title,
      status: query.status,
      page: query.page,
      perPage: query.per_page,
    });

    return {
      course: {
        id: course.id,
        name: course.name,
        description: course.description,
        icon: course.icon,
        cover_image: course.coverImage,
        icon_url: resolveAddonStorageUrl(course.icon),
        cover_image_url: resolveAddonStorageUrl(course.coverImage),
        status: course.status,
      },
      items: result.items.map((v) => v.toResponseObject()),
      pagination: buildPaginationMeta(query.page, query.per_page, result.total),
    };
  }
}

