import { buildPaginationMeta, PaginationMeta } from '../../../../shared/utils/pagination';
import {
  IStudentRepository,
  StudentSearchResultItem,
} from '../../domain/repositories/IStudentRepository';
import { SearchStudentsQueryInput } from '../dto/StudentDTO';

export interface SearchStudentsResult {
  data: StudentSearchResultItem[];
  pagination?: PaginationMeta | undefined;
}

export class SearchStudentsUseCase {
  constructor(private readonly studentRepository: IStudentRepository) {}

  async execute(
    input: SearchStudentsQueryInput,
    creatorId?: number | undefined,
    allowedStudentIds?: number[] | undefined
  ): Promise<SearchStudentsResult> {
    const usePagination = input.page !== undefined || input.per_page !== undefined;
    const page = input.page ?? 1;
    const perPage = input.per_page ?? 15;

    const { items, total } = await this.studentRepository.searchStudents({
      firstName: input.firstname ?? input.first_name,
      lastName: input.lastname ?? input.last_name,
      email: input.email,
      status: input.status,
      batchId: input.batch_id,
      sectionId: input.section_id,
      page: usePagination ? page : undefined,
      perPage: usePagination ? perPage : undefined,
      creatorId,
      allowedStudentIds,
    });

    if (usePagination) {
      return {
        data: items,
        pagination: buildPaginationMeta(page, perPage, total),
      };
    }

    return { data: items };
  }
}

