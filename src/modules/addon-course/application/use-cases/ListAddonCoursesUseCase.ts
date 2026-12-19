import { IAddonCourseRepository } from '../../domain/repositories/IAddonCourseRepository';
import { ListAddonCoursesQuery } from '../dto/AddonCourseDTO';
import { buildPaginationMeta } from '../../../../shared/utils/pagination';

export class ListAddonCoursesUseCase {
  constructor(private readonly addonCourseRepo: IAddonCourseRepository) {}

  async execute(query: ListAddonCoursesQuery) {
    const result = await this.addonCourseRepo.findManyForStaff({
      name: query.name,
      status: query.status,
      page: query.page,
      perPage: query.per_page,
    });

    return {
      items: result.items.map((course) => course.toResponseObject()),
      pagination: buildPaginationMeta(query.page, query.per_page, result.total),
    };
  }
}

