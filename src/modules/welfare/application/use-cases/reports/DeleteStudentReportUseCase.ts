import { IStudentReportRepository } from '../../../domain/repositories/IStudentReportRepository';
import { NotFoundError } from '../../../../../shared/errors/NotFoundError';
import { ForbiddenError } from '../../../../../shared/errors/ForbiddenError';
import { normalizeStaffRole } from '../../services/WelfareAccessService';
import { ReportActor } from './CreateStudentReportUseCase';

export class DeleteStudentReportUseCase {
  constructor(private readonly reportRepository: IStudentReportRepository) {}

  async execute(reportId: number, actor: ReportActor): Promise<void> {
    if (actor.type !== 'institution_user' || normalizeStaffRole(actor.role) !== 'Admin') {
      throw new ForbiddenError('Only Admin can delete student reports');
    }

    const report = await this.reportRepository.findById(reportId);

    if (!report || report.status === 'deleted') {
      throw new NotFoundError('Student report not found');
    }

    await this.reportRepository.softDelete(reportId, actor.id);
  }
}
