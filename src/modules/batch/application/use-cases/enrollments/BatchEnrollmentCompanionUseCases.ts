import { ForbiddenError } from '../../../../../shared/errors/ForbiddenError';
import {
  IBatchEnrollmentRepository,
  MarkSelfPlacedResult,
  SectionStudentItem,
  StudentSectionMentorsGroup,
  UpdateExpectedEndDateResult,
} from '../../../domain/repositories/IBatchEnrollmentRepository';
import { MarkSelfPlacedInput, UpdateExpectedEndDateInput } from '../../dto/BatchEnrollmentDTO';
import { BatchAccessPolicy, BatchActor } from '../batches/BatchAccessPolicy';

export class BatchEnrollmentCompanionUseCases {
  constructor(
    private readonly repository: IBatchEnrollmentRepository,
    private readonly access: BatchAccessPolicy,
  ) {}

  async listStudentsBySection(actor: BatchActor, sectionId: number): Promise<SectionStudentItem[]> {
    const scope = await this.access.authorize(actor, 'view');
    return this.repository.listStudentsBySection(sectionId, scope);
  }

  async updateExpectedEndDate(actor: BatchActor, input: UpdateExpectedEndDateInput): Promise<UpdateExpectedEndDateResult> {
    await this.access.authorize(actor, 'assign');
    return this.repository.updateExpectedEndDate(
      input.student_section_id,
      new Date(input.expected_end_date),
      actor.id,
    );
  }

  async getStudentMentors(actor: BatchActor, studentId: number): Promise<StudentSectionMentorsGroup[]> {
    if (actor.type === 'student') {
      if (studentId !== actor.id) {
        throw new ForbiddenError('You can only view mentors for your own account');
      }
      return this.repository.findStudentMentors(actor.id, null);
    }

    const scope = await this.access.authorize(actor, 'view');
    return this.repository.findStudentMentors(studentId, scope);
  }

  async markSelfPlaced(actor: BatchActor, input: MarkSelfPlacedInput): Promise<MarkSelfPlacedResult> {
    await this.access.authorize(actor, 'assign');
    return this.repository.markSelfPlaced(
      input.student_id,
      input.self_placed,
      actor.id,
      input.student_section_id,
    );
  }
}

