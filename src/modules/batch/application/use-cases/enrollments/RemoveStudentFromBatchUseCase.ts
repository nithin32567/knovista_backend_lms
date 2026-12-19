import { NotFoundError } from '../../../../../shared/errors/NotFoundError';
import { IBatchEnrollmentRepository } from '../../../domain/repositories/IBatchEnrollmentRepository';
import { BatchAccessPolicy, BatchActor } from '../batches/BatchAccessPolicy';

export class RemoveStudentFromBatchUseCase {
  constructor(
    private readonly repository: IBatchEnrollmentRepository,
    private readonly access: BatchAccessPolicy,
  ) {}

  async execute(actor: BatchActor, batchId: number, studentId: number): Promise<void> {
    await this.access.authorize(actor, 'assign');
    const removed = await this.repository.removeFromBatch(batchId, studentId, actor.id);
    if (!removed) {
      throw new NotFoundError('Student assignment to this batch not found');
    }
  }
}

