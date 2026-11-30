import { IStudentReportRepository } from '../../../domain/repositories/IStudentReportRepository';
import { CANONICAL_REPORT_HEADS } from '../../../domain/enums/StudentReportHeadType';
import { StudentReportHeadResponseDTO } from '../../dto/StudentReportDTO';

export class GetReportHeadsUseCase {
  constructor(private readonly reportRepository: IStudentReportRepository) {}

  async execute(): Promise<StudentReportHeadResponseDTO[]> {
    await this.reportRepository.ensureDefaultHeads(CANONICAL_REPORT_HEADS);
    const heads = await this.reportRepository.findActiveHeads();
    return heads.map((head) => head.toResponseObject());
  }
}
