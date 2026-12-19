import { IAddonCourseRepository } from '../../domain/repositories/IAddonCourseRepository';
import { ListAddonCourseStudentsQuery } from '../dto/AddonCourseDTO';
import { NotFoundError } from '../../../../shared/errors/NotFoundError';
import { buildPaginationMeta } from '../../../../shared/utils/pagination';
import { resolveAddonStorageUrl } from '../../domain/entities/AddonCourseVideo';

export class ListAddonCourseStudentsUseCase {
  constructor(private readonly addonCourseRepo: IAddonCourseRepository) {}

  async execute(courseId: number, query: ListAddonCourseStudentsQuery) {
    const course = await this.addonCourseRepo.findById(courseId);
    if (!course) {
      throw new NotFoundError('Addon course not found');
    }

    const totalVideos = await this.addonCourseRepo.countActiveVideosByCourse(courseId);
    const result = await this.addonCourseRepo.listCourseStudents({
      addonCourseId: courseId,
      search: query.search,
      status: query.status,
      page: query.page,
      perPage: query.per_page,
    });

    const items = result.items.map((row) => {
      const completed = Math.min(row.completedVideos, totalVideos);
      const percentage =
        totalVideos > 0 ? Math.round((completed / totalVideos) * 10000) / 100 : 0;

      return {
        id: row.id,
        student_id: row.studentId,
        student_name: row.studentName,
        mobile_no: row.mobileNo,
        email: row.email,
        start_datetime: row.startDatetime.toISOString(),
        last_updated: row.lastUpdated.toISOString(),
        end_datetime: row.endDatetime ? row.endDatetime.toISOString() : null,
        status: row.status,
        completed_videos: completed,
        total_videos: totalVideos,
        completion_percentage: percentage,
      };
    });

    return {
      course: {
        id: course.id,
        name: course.name,
        icon: course.icon,
        cover_image: course.coverImage,
        icon_url: resolveAddonStorageUrl(course.icon),
        cover_image_url: resolveAddonStorageUrl(course.coverImage),
        status: course.status,
      },
      items,
      pagination: buildPaginationMeta(query.page, query.per_page, result.total),
    };
  }
}

