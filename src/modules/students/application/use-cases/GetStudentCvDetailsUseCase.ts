import {
  IStudentCvRepository,
  StudentCvDetailsItem,
} from '../../domain/repositories/IStudentCvRepository';
import { StudentCvDetailsQueryInput } from '../dto/StudentCvDTO';
import {
  StudentCvAccessPolicy,
  StudentCvActor,
} from '../services/StudentCvAccessPolicy';

export class GetStudentCvDetailsUseCase {
  constructor(
    private readonly studentCvRepository: IStudentCvRepository,
    private readonly accessPolicy: StudentCvAccessPolicy
  ) {}

  async execute(
    actor: StudentCvActor,
    query: StudentCvDetailsQueryInput
  ): Promise<StudentCvDetailsItem[]> {
    await this.accessPolicy.requireAnyPermission(actor, ['cv.view']);
    const allowedStudentIds = await this.accessPolicy.resolveAllowedStudentIds(actor);

    return this.studentCvRepository.findDetails({
      certificateStatus: query.certificate_status,
      cv: query.cv,
      hasCv: query.has_cv,
      studentName: query.student_name,
      email: query.email,
      sectionId: query.section_id,
      allowedStudentIds,
    });
  }
}

