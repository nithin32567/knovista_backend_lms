import { buildPaginationMeta, PaginationMeta } from '../../../../shared/utils/pagination';
import {
  CertificateActorContext,
  ICertificateRepository,
} from '../../domain/repositories/ICertificateRepository';
import { ListCertificatesQueryInput } from '../dto/CertificateDTO';

function normalizeSearchTerm(value: string | undefined): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  const trimmed = value.trim().toLowerCase();
  return trimmed === '' ? undefined : trimmed;
}

export interface ListCertificatesOutput {
  data: ReturnType<
    import('../../domain/entities/Certificate').StudentSectionCertificate['toListResponseObject']
  >[];
  pagination: PaginationMeta;
}

export class ListCertificatesUseCase {
  constructor(private readonly certificateRepo: ICertificateRepository) {}

  async execute(
    query: ListCertificatesQueryInput,
    actor: CertificateActorContext,
    baseUrl: string
  ): Promise<ListCertificatesOutput> {
    const { items, total } = await this.certificateRepo.listCertificates({
      studentId: query.student_id,
      studentSectionId: query.student_section_id,
      certificateTypeId: query.certificate_type_id,
      status: query.status,
      batchName: normalizeSearchTerm(query.batch_name),
      programName: normalizeSearchTerm(query.program_name),
      loginStatus: query.login_status,
      keyword: normalizeSearchTerm(query.keyword),
      page: query.page,
      perPage: query.per_page,
      actor,
    });

    const normalizedBaseUrl = baseUrl.replace(/\/+$/, '');
    const data = items.map((item) => {
      const fileUrl = item.certificateFilePath
        ? `${normalizedBaseUrl}/api/certificate-files/${item.id}`
        : null;
      return item.toListResponseObject(fileUrl);
    });

    return {
      data,
      pagination: buildPaginationMeta(query.page, query.per_page, total),
    };
  }
}

