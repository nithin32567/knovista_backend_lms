import { ForbiddenError } from '../../../../../shared/errors/ForbiddenError';
import { NotFoundError } from '../../../../../shared/errors/NotFoundError';
import { ValidationError } from '../../../../../shared/errors/ValidationError';
import { BatchCatalogQuery, CreateBatchCatalogInput, UpdateBatchCatalogInput } from '../../dto/BatchCatalogDTO';
import { IBatchCatalogRepository } from '../../../domain/repositories/IBatchRepository';
import { BatchAccessPolicy, BatchActor } from './BatchAccessPolicy';

const indiaOffsetMilliseconds = (5 * 60 + 30) * 60_000;

export class BatchCatalogUseCases {
  constructor(
    private readonly repository: IBatchCatalogRepository,
    private readonly access: BatchAccessPolicy,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async list(actor: BatchActor, query: BatchCatalogQuery) {
    const scope = await this.access.authorize(actor, 'view');
    const page = query.page === undefined && query.per_page === undefined
      ? undefined
      : { number: query.page ?? 1, size: query.per_page ?? 20 };

    const result = await this.repository.listCatalog(scope, {
      status: query.status,
      batchType: query.batch_type,
      tutorId: query.tutor_id,
      qaId: query.quality_analyst_id,
      placementOfficerId: query.placement_officer_id,
      programId: query.program_id,
      sectionId: query.section_id,
      name: query.name,
      startDate: query.batch_start_date ? new Date(query.batch_start_date) : undefined,
      endDate: query.batch_end_date ? new Date(query.batch_end_date) : undefined,
    }, page);

    return { ...result, page };
  }

  async getById(actor: BatchActor, id: number) {
    const scope = await this.access.authorize(actor, 'view');
    const entry = await this.repository.findCatalogById(id, scope);
    if (!entry) throw new NotFoundError('Batch not found');
    return entry;
  }

  async create(actor: BatchActor, input: CreateBatchCatalogInput) {
    await this.access.authorize(actor, 'create');
    return this.repository.createCatalog({
      programId: input.program_id,
      sectionId: input.section_id,
      batchName: input.name,
      batchType: input.batch_type,
      configuredInternCount: input.no_of_interns,
      tutorId: input.tutor_id ?? null,
      qaId: input.quality_analyst_id ?? null,
      placementOfficerId: input.placement_officer_id ?? null,
      startDate: new Date(input.batch_start_date),
      endDate: new Date(input.batch_end_date),
      status: input.status,
      createdBy: actor.id,
      updatedBy: actor.id,
    });
  }

  async update(actor: BatchActor, id: number, input: UpdateBatchCatalogInput) {
    const scope = await this.access.authorize(actor, 'edit');

    const entry = await this.repository.updateCatalog(id, scope, (current) => {
      const { batch } = current;
      const reassigned = (
        (input.program_id !== undefined && input.program_id !== current.program.id)
        || (input.section_id !== undefined && input.section_id !== batch.sectionId)
        || (input.tutor_id !== undefined && input.tutor_id !== (batch.tutorId ?? null))
        || (input.quality_analyst_id !== undefined && input.quality_analyst_id !== (batch.qaId ?? null))
        || (input.placement_officer_id !== undefined && input.placement_officer_id !== (batch.placementOfficerId ?? null))
      );
      if (reassigned && scope.type !== 'all') {
        throw new ForbiddenError('Only administrators and team leads can change batch assignments');
      }

      const startDate = input.batch_start_date ? new Date(input.batch_start_date) : undefined;
      const endDate = input.batch_end_date ? new Date(input.batch_end_date) : undefined;
      const effectiveStart = startDate ?? batch.startDate;
      const effectiveEnd = endDate ?? batch.endDate;
      if ((startDate || endDate) && effectiveStart && effectiveEnd && effectiveEnd < effectiveStart) {
        const field = endDate ? 'batch_end_date' : 'batch_start_date';
        throw new ValidationError('Invalid batch dates', {
          [field]: ['The batch end date must be on or after the batch start date.'],
        });
      }

      return {
        programId: input.program_id,
        sectionId: input.section_id,
        batchName: input.name,
        batchType: input.batch_type,
        configuredInternCount: input.no_of_interns,
        tutorId: input.tutor_id,
        qaId: input.quality_analyst_id,
        placementOfficerId: input.placement_officer_id,
        startDate,
        endDate,
        status: input.status,
        updatedBy: actor.id,
      };
    });

    if (!entry) throw new NotFoundError('Batch not found');
    return entry;
  }

  async delete(actor: BatchActor, id: number): Promise<void> {
    await this.access.authorize(actor, 'delete');
    if (!(await this.repository.deleteCatalog(id, actor.id))) {
      throw new NotFoundError('Batch not found');
    }
  }

  async roster(actor: BatchActor, id: number) {
    const scope = await this.access.authorize(actor, 'view');
    const result = await this.repository.findRoster(id, scope);
    if (!result) throw new NotFoundError('Batch not found');

    const now = this.now().getTime();
    const today = new Date(now + indiaOffsetMilliseconds).toISOString().slice(0, 10);
    const batch = result.entry.batch;
    const batchCompleted = batch.status.toLowerCase() === 'completed';
    const batchEnd = batch.endDate?.toISOString().slice(0, 10);
    const batchPastEnd = batchEnd !== undefined && today > batchEnd;

    const students = result.enrollments.map((enrollment) => {
      const student = enrollment.student;
      const end = enrollment.endDate?.toISOString().slice(0, 10);
      let status = student?.status ?? null;
      if (batchCompleted) {
        status = 'Completed';
      } else if (batchPastEnd) {
        status = end !== undefined && end > today ? 'Active' : 'Completed';
      }

      const loginUpdated = student?.loginStatusUpdatedAt?.getTime();
      const loginActive = student?.loginStatus === 'active' || student?.loginStatus === '1';
      const loginStatus = loginActive && loginUpdated !== undefined && loginUpdated >= now - 5 * 60_000;
      const progress = enrollment.totalItems === 0
        ? 0
        : Math.round(enrollment.completedItems * 10_000 / enrollment.totalItems) / 100;

      return { enrollment, status, loginStatus, progress };
    });

    return { entry: result.entry, students };
  }
}
